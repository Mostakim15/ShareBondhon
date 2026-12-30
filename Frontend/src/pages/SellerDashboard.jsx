import { useCallback, useEffect, useState } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Boxes,
  Camera,
  Eye,
  FileText,
  MessageSquare,
  Package,
  Pencil,
  Percent,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Store,
  Trash2,
  Wallet,
  X,
} from "lucide-react";
import {
  SearchInput,
  SeeMoreBar,
  TimeSortSelect,
  matchSearch,
  sortByTime,
  useListLimits,
  useTimeSort,
} from "../components/ListControls";
import {
  EMPTY_PAYOUT_DETAILS,
  PayoutDetailsGrid,
  PayoutMethodFields,
  buildPayoutFormData,
  validatePayoutInput,
} from "../components/PayoutFields";
import BdPhoneInput from "../components/BdPhoneInput";
import ChatInboxPanel from "../components/ChatInboxPanel";
import ProductImageSlots from "../components/ProductImageSlots";
import SellerKycPanel from "../components/SellerKycPanel";
import ShareBondhonLoader from "../components/ShareBondhonLoader";
import { useLang } from "../context/LanguageContext";
import { unwrapList } from "../services/apiClient";
import { fmtDateTime } from "../utils/format";
import {
  addressesApi,
  categoriesApi,
  commissionsApi,
  inventoryApi,
  ordersApi,
  productsApi,
  sellersApi,
  walletsApi,
} from "../services/endpoints";

function CompletionRing({ percentage = 0, label }) {
  const pct = Math.max(0, Math.min(100, Number(percentage) || 0));
  const size = 48;
  const stroke = 4.5;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ - (pct / 100) * circ;
  const color = pct >= 100 ? "#10b981" : "#ea580c";

  return (
    <div
      title={label}
      style={{
        position: "relative",
        width: size,
        height: size,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        flexShrink: 0,
      }}
    >
      <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="#fff"
          stroke="#e2e8f0"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeDasharray={circ}
          strokeDashoffset={offset}
          strokeLinecap="round"
          style={{ transition: "stroke-dashoffset 320ms ease" }}
        />
      </svg>
      <span
        className="numeric"
        style={{
          position: "absolute",
          fontSize: "0.72rem",
          fontWeight: 800,
          color: pct >= 100 ? "#065f46" : "#9a3412",
          lineHeight: 1,
        }}
      >
        {label}
      </span>
    </div>
  );
}

export default function SellerDashboard({ onNotify, onNavigate }) {
  const { lang, fmtDigits, fmtMoney } = useLang();
  const isBn = lang === "bn";
  const tr = (bn, en) => (isBn ? bn : en);

  const [tab, setTab] = useState("products");
  const [editingProfile, setEditingProfile] = useState(false);
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [showKycModal, setShowKycModal] = useState(false);
  const [pricingProduct, setPricingProduct] = useState(null);
  const [pricingForm, setPricingForm] = useState({ price: "", original_price: "", is_free: false });
  const [savingPricing, setSavingPricing] = useState(false);
  const [walletFilter, setWalletFilter] = useState("ALL"); // ALL | WITHDRAW | ADD
  const [warningSearch, setWarningSearch] = useState("");
  const [docSearch, setDocSearch] = useState("");
  const [productSearch, setProductSearch] = useState("");
  const [inventorySearch, setInventorySearch] = useState("");
  const [orderSearch, setOrderSearch] = useState("");
  const [earningSearch, setEarningSearch] = useState("");
  const [walletSearch, setWalletSearch] = useState("");
  const { getLimit, showMore, resetLimit } = useListLimits();
  const { getSort, setSort } = useTimeSort("DESC");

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
  const [addresses, setAddresses] = useState([]);
  const [subcategories, setSubcategories] = useState([]);
  const [avatarUploading, setAvatarUploading] = useState(false);
  const [showPickupForm, setShowPickupForm] = useState(false);
  const [savingPickup, setSavingPickup] = useState(false);
  const [pickupForm, setPickupForm] = useState({
    full_name: "",
    phone: "",
    division: "Dhaka",
    district: "Dhaka",
    area: "",
    street_address: "",
    address_type: "PICKUP",
    is_default: false,
  });

  // Shop form
  const [shopForm, setShopForm] = useState({
    shop_name: "",
    shop_description: "",
    business_type: "INDIVIDUAL",
    business_address: "",
  });
  const [docForm, setDocForm] = useState({
    document_type: "TRADE_LICENSE",
    private_file_key: "",
    document_number_masked: "",
  });

  // Product form
  const [prodType, setProdType] = useState("BOOK");
  const [prodForm, setProdForm] = useState({
    subcategory: "",
    title: "",
    description: "",
    brand: "",
    condition: "GOOD",
    price: "",
    original_price: "",
    is_free: false,
    initial_stock: 5,
    author: "",
    generic_name: "",
    manufacturer: "",
    batch_number: "",
    expiry_date: "2028-06-01",
    units_per_strip: "10",
    unit_price: "",
    strip_price: "",
    prescription_required: false,
    size: "L",
    color: "",
    material: "",
  });

  // Payout create form & saved methods (max 2)
  const [savedMethods, setSavedMethods] = useState([]);
  const [saveForFuture, setSaveForFuture] = useState(false);
  const [saveMethodLabel, setSaveMethodLabel] = useState("");
  const [payoutAmount, setPayoutAmount] = useState("");
  const [payoutMethod, setPayoutMethod] = useState("BKASH");
  const [payoutDetails, setPayoutDetails] = useState({ ...EMPTY_PAYOUT_DETAILS });
  const [payoutDocFile, setPayoutDocFile] = useState(null);
  const [submittingPayout, setSubmittingPayout] = useState(false);

  // Payout email OTP modal state
  const [otpModalOpen, setOtpModalOpen] = useState(false);
  const [otpCode, setOtpCode] = useState("");
  const [otpMaskedEmail, setOtpMaskedEmail] = useState("");
  const [otpCooldown, setOtpCooldown] = useState(0);
  const [otpSending, setOtpSending] = useState(false);
  const [otpVerifying, setOtpVerifying] = useState(false);

  useEffect(() => {
    if (otpCooldown <= 0) return undefined;
    const t = setTimeout(() => setOtpCooldown((c) => Math.max(0, c - 1)), 1000);
    return () => clearTimeout(t);
  }, [otpCooldown]);

  // Payout view / edit modals
  const [viewingPayout, setViewingPayout] = useState(null);
  const [editingPayout, setEditingPayout] = useState(null);
  const [editPayoutAmount, setEditPayoutAmount] = useState("");
  const [editPayoutMethod, setEditPayoutMethod] = useState("BKASH");
  const [editPayoutDetails, setEditPayoutDetails] = useState({ ...EMPTY_PAYOUT_DETAILS });
  const [editPayoutDocFile, setEditPayoutDocFile] = useState(null);
  const [savingEditPayout, setSavingEditPayout] = useState(false);

  const [adjustDelta, setAdjustDelta] = useState({});
  const [slotFiles, setSlotFiles] = useState({});
  const [uploadingForId, setUploadingForId] = useState(null);
  const [existingSlotFiles, setExistingSlotFiles] = useState({});
  const [initialLoading, setInitialLoading] = useState(true);

  const loadData = useCallback(async () => {
    try {
      const [me, myProds, inv, sOrders, earn, w, wTx, pHist, savedPm, dList, warnList, subList, addrList] =
        await Promise.all([
          sellersApi.me().catch(() => null),
          productsApi.myProducts().catch(() => []),
          inventoryApi.list().catch(() => []),
          ordersApi.sellerOrders().catch(() => []),
          commissionsApi.myEarnings().catch(() => []),
          walletsApi.myWallet().catch(() => null),
          walletsApi.transactions().catch(() => []),
          walletsApi.payoutHistory().catch(() => []),
          walletsApi.paymentMethods().catch(() => ({ results: [] })),
          sellersApi.documents().catch(() => []),
          sellersApi.myWarnings().catch(() => []),
          categoriesApi.listSubs().catch(() => []),
          addressesApi.list().catch(() => []),
        ]);
      setSavedMethods(unwrapList(savedPm));
      setSeller(me);
      if (me) {
        setShopForm({
          shop_name: me.shop_name,
          shop_description: me.shop_description || "",
          business_type: me.business_type || "INDIVIDUAL",
          business_address: me.business_address || "",
        });
      }
      setProducts(unwrapList(myProds));
      setInventory(unwrapList(inv));
      setOrders(unwrapList(sOrders));
      setEarnings(unwrapList(earn));
      setWallet(w);
      setWalletTxs(unwrapList(wTx));
      setPayouts(unwrapList(pHist));
      setDocs(unwrapList(dList));
      setWarnings(unwrapList(warnList));
      setAddresses(unwrapList(addrList));
      const subs = unwrapList(subList);
      setSubcategories(subs);
      if (subs.length) {
        setProdForm((prev) => (prev.subcategory ? prev : { ...prev, subcategory: subs[0].id }));
      }
    } catch (err) {
      onNotify(err.message, "info");
    } finally {
      setInitialLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCopy = async (text, label) => {
    try {
      await navigator.clipboard.writeText(String(text));
      onNotify(tr(`${label} কপি হয়েছে!`, `${label} copied!`), "success");
    } catch {
      onNotify(tr("কপি করা যায়নি।", "Could not copy."), "info");
    }
  };

  const handleSaveInlinePickup = async () => {
    if (
      !pickupForm.full_name.trim() ||
      !pickupForm.phone.trim() ||
      !pickupForm.district.trim() ||
      !pickupForm.street_address.trim()
    ) {
      onNotify(
        tr("নাম, ফোন, জেলা ও বিস্তারিত ঠিকানা পূরণ করুন।", "Please fill in name, phone, district, and street address."),
        "info"
      );
      return;
    }
    setSavingPickup(true);
    try {
      const created = await addressesApi.create({ ...pickupForm, address_type: "PICKUP" });
      await sellersApi.updateMe({ business_address: created.id });
      setShowPickupForm(false);
      setPickupForm({
        full_name: "",
        phone: "",
        division: "Dhaka",
        district: "Dhaka",
        area: "",
        street_address: "",
        address_type: "PICKUP",
        is_default: false,
      });
      await loadData();
      onNotify(
        tr("পিকআপ ঠিকানা সংরক্ষিত হয়েছে! এখন আপনি পণ্য যোগ করতে পারবেন।", "Pickup address saved! You can now add products."),
        "success"
      );
    } catch (err) {
      onNotify(err.message, "info");
    } finally {
      setSavingPickup(false);
    }
  };

  const handleCreateProduct = async (e, submitAfter = false) => {
    e?.preventDefault?.();
    if (!seller?.business_address) {
      onNotify(
        tr(
          "পণ্য যোগ করতে প্রথমে 'শপ প্রোফাইল ও KYC' ট্যাবে পিকআপ ঠিকানা যোগ করুন।",
          "Please add your shop pickup address in Shop Profile & KYC before adding products."
        ),
        "info"
      );
      setTab("overview");
      setEditingProfile(true);
      setShowPickupForm(true);
      return;
    }
    const kycMissing = seller?.kyc_missing || [];
    if (submitAfter && kycMissing.length > 0) {
      onNotify(
        tr(
          "পণ্য অনুমোদনের জন্য আবেদন করতে প্রথমে সম্পূর্ণ KYC তথ্য পূরণ করুন।",
          "Please complete all required KYC fields before submitting products for approval."
        ),
        "info"
      );
      setShowKycModal(true);
      return;
    }
    if (!prodForm.title.trim() || (!prodForm.is_free && (!prodForm.price || Number(prodForm.price) <= 0)) || !prodForm.subcategory) {
      onNotify(
        tr("পণ্যের নাম, সাব-ক্যাটাগরি ও সঠিক দাম পূরণ করুন।", "Please enter product title, subcategory, and a valid price."),
        "info"
      );
      return;
    }
    const payload = {
      subcategory: prodForm.subcategory,
      title: prodForm.title,
      description: prodForm.description,
      brand: prodForm.brand,
      condition: prodForm.condition,
      is_free: Boolean(prodForm.is_free),
      price: prodForm.is_free ? "0.00" : prodForm.price,
      original_price: prodForm.original_price ? prodForm.original_price : null,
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
        units_per_strip: prodForm.units_per_strip ? Number(prodForm.units_per_strip) : null,
        unit_price: prodForm.unit_price ? String(prodForm.unit_price) : null,
        strip_price: prodForm.strip_price ? String(prodForm.strip_price) : null,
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
          onNotify(
            tr(`${angle} ছবি আপলোড ব্যর্থ: ${imgErr.message}`, `${angle} image upload failed: ${imgErr.message}`),
            "info"
          );
        }
      }
      let submittedOk = false;
      if (submitAfter) {
        try {
          await productsApi.submit(created.id);
          submittedOk = true;
        } catch (subErr) {
          onNotify(subErr.message, "info");
          if (subErr.data?.kyc_required) setShowKycModal(true);
        }
      }
      Object.values(slotFiles).forEach((s) => URL.revokeObjectURL(s.previewUrl));
      setSlotFiles({});
      setProdForm((prev) => ({
        ...prev,
        title: "",
        description: "",
        price: "",
        original_price: "",
        is_free: false,
        brand: "",
      }));
      setShowAddProduct(false);
      await loadData();
      if (submittedOk) {
        onNotify(
          tr(
            `পণ্য তৈরি হয়েছে এবং ম্যানেজার অনুমোদনের জন্য জমা দেওয়া হয়েছে! (${fmtDigits(uploadedCount)}টি ছবি)`,
            `Product created & submitted for manager approval! (${uploadedCount} photo(s))`
          ),
          "success"
        );
      } else {
        onNotify(
          uploadedCount > 0
            ? tr(
                `পণ্য ও ${fmtDigits(uploadedCount)}টি ছবি ড্রাফট হিসেবে সংরক্ষিত হয়েছে! KYC সম্পূর্ণ করে 'রিভিউতে পাঠান' ক্লিক করুন।`,
                `Product and ${uploadedCount} photo(s) saved as draft! Complete KYC to submit for review.`
              )
            : tr(
                "পণ্য ড্রাফট হিসেবে তৈরি হয়েছে! KYC সম্পূর্ণ করে 'রিভিউতে পাঠান' ক্লিক করুন।",
                "Product saved as draft! Complete KYC to submit for review."
              ),
          "success"
        );
      }
    } catch (err) {
      onNotify(err.message, "info");
    }
  };

  const handleUploadExistingImages = async (product) => {
    const entries = Object.entries(existingSlotFiles);
    if (!entries.length) {
      onNotify(tr("প্রথমে অন্তত ১টি ছবি নির্বাচন করুন।", "Select at least 1 photo first."), "info");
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
    onNotify(
      tr(`${fmtDigits(ok)}টি ছবি সফলভাবে আপলোড হয়েছে!`, `${ok} photo(s) uploaded successfully!`),
      "success"
    );
  };

  const handleAvatarChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      onNotify(tr("শুধুমাত্র JPG, PNG বা WEBP ছবি দেওয়া যাবে।", "Only JPG, PNG, or WEBP images are allowed."), "info");
      return;
    }
    if (file.size > 4 * 1024 * 1024) {
      onNotify(tr("ছবির সাইজ সর্বোচ্চ ৪ MB হতে হবে।", "Image must be 4 MB or smaller."), "info");
      return;
    }
    const fd = new FormData();
    fd.append("profile_image", file);
    setAvatarUploading(true);
    try {
      const updated = await sellersApi.uploadAvatar(fd);
      setSeller(updated);
      onNotify(tr("শপের প্রোফাইল ছবি আপলোড হয়েছে!", "Shop profile photo uploaded!"), "success");
    } catch (err) {
      onNotify(err.message, "info");
    } finally {
      setAvatarUploading(false);
    }
  };

  const getDraftAccountRef = () =>
    payoutMethod === "BANK"
      ? [payoutDetails.bank_name, payoutDetails.account_number].filter(Boolean).join(" · ")
      : (payoutDetails.mobile_number || "").trim();

  const requestWithdrawOtp = async () => {
    setOtpSending(true);
    try {
      const res = await walletsApi.sendPayoutOtp({
        amount: payoutAmount,
        payment_method: payoutMethod,
        account_reference: getDraftAccountRef(),
      });
      setOtpMaskedEmail(res.masked_email || seller?.email || "");
      setOtpCooldown(60);
      setOtpCode("");
      setOtpModalOpen(true);
      onNotify(
        tr(
          `আপনার ইমেইলে (${res.masked_email || seller?.email || ""}) ৬ ডিজিটের OTP পাঠানো হয়েছে!`,
          `A 6-digit OTP has been sent to ${res.masked_email || seller?.email || "your email"}!`
        ),
        "success"
      );
    } catch (err) {
      onNotify(err.message, "info");
    } finally {
      setOtpSending(false);
    }
  };

  const handleCreatePayout = async (e) => {
    e.preventDefault();
    const errMsg = validatePayoutInput(
      { amount: payoutAmount, payment_method: payoutMethod, details: payoutDetails },
      tr
    );
    if (errMsg) {
      onNotify(errMsg, "info");
      return;
    }
    if (Number(payoutAmount) > Number(wallet?.available_balance || 0)) {
      onNotify(
        tr("আপনার উত্তোলনযোগ্য ব্যালেন্স পর্যাপ্ত নয়।", "Insufficient available wallet balance."),
        "info"
      );
      return;
    }
    setSubmittingPayout(true);
    try {
      await requestWithdrawOtp();
    } finally {
      setSubmittingPayout(false);
    }
  };

  const handleConfirmPayoutWithOtp = async (e) => {
    e.preventDefault();
    const cleanOtp = otpCode.trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      onNotify(tr("ইমেইল থেকে পাওয়া সঠিক ৬ ডিজিটের OTP লিখুন।", "Please enter the valid 6-digit OTP from your email."), "info");
      return;
    }
    setOtpVerifying(true);
    try {
      const fd = buildPayoutFormData({
        amount: payoutAmount,
        payment_method: payoutMethod,
        details: payoutDetails,
        docFile: payoutDocFile,
      });
      fd.append("otp_code", cleanOtp);
      if (saveForFuture && savedMethods.length < 2) {
        fd.append("save_payment_method", "true");
        if (saveMethodLabel.trim()) fd.append("payment_method_label", saveMethodLabel.trim());
      }
      const created = await walletsApi.payoutRequest(fd);
      setOtpModalOpen(false);
      setOtpCode("");
      setPayoutAmount("");
      setPayoutDetails({ ...EMPTY_PAYOUT_DETAILS });
      setPayoutDocFile(null);
      setSaveForFuture(false);
      setSaveMethodLabel("");
      await loadData();
      onNotify(
        created?.save_warning
          ? tr(
              `পেআউট অনুরোধ সফল! নোট: ${created.save_warning}`,
              `Payout submitted! Note: ${created.save_warning}`
            )
          : tr(
              "OTP যাচাই সফল ও পেআউট অনুরোধ জমা হয়েছে! ম্যানেজার অনুমোদনের আগে পর্যন্ত আপনি তথ্য আপডেট করতে পারবেন।",
              "OTP verified & payout request submitted! You can update it until the manager approves."
            ),
        "success"
      );
    } catch (err) {
      onNotify(err.message, "info");
    } finally {
      setOtpVerifying(false);
    }
  };

  const handleApplySavedMethod = (pm) => {
    const m = (pm.payment_method || "BKASH").toUpperCase();
    setPayoutMethod(m);
    setPayoutDetails({
      ...EMPTY_PAYOUT_DETAILS,
      ...(pm.payment_details || {}),
      mobile_number: pm.payment_details?.mobile_number || (m !== "BANK" ? pm.account_reference || "" : ""),
    });
    setSaveForFuture(false);
    onNotify(
      tr(
        `"${pm.label || pm.payment_method}" তথ্য ফর্মে যুক্ত হয়েছে!`,
        `Loaded "${pm.label || pm.payment_method}" into the form!`
      ),
      "success"
    );
  };

  const handleDeleteSavedMethod = async (id) => {
    try {
      await walletsApi.deletePaymentMethod(id);
      await loadData();
      onNotify(tr("সংরক্ষিত পেমেন্ট তথ্য মুছে ফেলা হয়েছে।", "Saved payment method removed."), "info");
    } catch (err) {
      onNotify(err.message, "info");
    }
  };

  const openEditPayoutModal = (po) => {
    setEditingPayout(po);
    setEditPayoutAmount(String(Number(po.amount)));
    setEditPayoutMethod((po.payment_method || "BKASH").toUpperCase());
    setEditPayoutDetails({
      ...EMPTY_PAYOUT_DETAILS,
      ...(po.payment_details || {}),
      mobile_number: po.payment_details?.mobile_number || (po.payment_method !== "BANK" ? po.account_reference || "" : ""),
    });
    setEditPayoutDocFile(null);
  };

  const handleSaveEditPayout = async (e) => {
    e.preventDefault();
    if (!editingPayout) return;
    const errMsg = validatePayoutInput(
      { amount: editPayoutAmount, payment_method: editPayoutMethod, details: editPayoutDetails },
      tr
    );
    if (errMsg) {
      onNotify(errMsg, "info");
      return;
    }
    setSavingEditPayout(true);
    try {
      const fd = buildPayoutFormData({
        amount: editPayoutAmount,
        payment_method: editPayoutMethod,
        details: editPayoutDetails,
        docFile: editPayoutDocFile,
      });
      await walletsApi.updatePayout(editingPayout.id, fd);
      setEditingPayout(null);
      setEditPayoutDocFile(null);
      await loadData();
      onNotify(tr("পেআউট অনুরোধের তথ্য আপডেট হয়েছে!", "Payout request updated successfully!"), "success");
    } catch (err) {
      onNotify(err.message, "info");
    } finally {
      setSavingEditPayout(false);
    }
  };

  const selectedPickupAddress = addresses.find((a) => String(a.id) === String(seller?.business_address));
  const completionPct = seller?.profile_completion?.percentage ?? 0;

  // Filtered wallet transactions & payout history
  const withdrawTxs = walletTxs.filter(
    (tx) => tx.transaction_type === "PAYOUT_REQUEST"
  );
  const addMoneyTxs = walletTxs.filter((tx) =>
    ["EARNING_RELEASED", "PENDING_EARNING", "PAYOUT_REJECTED_REFUND"].includes(tx.transaction_type)
  );
  const visibleTxs =
    walletFilter === "WITHDRAW"
      ? withdrawTxs
      : walletFilter === "ADD"
        ? addMoneyTxs
        : walletTxs;

  if (initialLoading) {
    return (
      <section className="panel-page">
        <div className="container">
          <div className="panel-card">
            <ShareBondhonLoader
              message={tr("বিক্রেতা ড্যাশবোর্ড লোড হচ্ছে...", "Loading Seller Dashboard...")}
              subtitle={tr(
                "আপনার পণ্য, অর্ডার ও ওয়ালেট তথ্য আনা হচ্ছে",
                "Fetching your products, orders, and wallet details"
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
        {/* শীর্ষ হেডার + গোলাকার প্রোফাইল সম্পূর্ণতা সূচক */}
        <div className="panel-header">
          <div style={{ display: "flex", gap: 14, alignItems: "center", flexWrap: "wrap" }}>
            <div
              style={{
                position: "relative",
                width: 60,
                height: 60,
                borderRadius: "50%",
                overflow: "hidden",
                border: "2px solid var(--color-primary)",
                background: "var(--color-primary-tint)",
                display: "grid",
                placeItems: "center",
                flexShrink: 0,
              }}
            >
              {seller?.profile_image_url ? (
                <img
                  src={seller.profile_image_url}
                  alt={seller.shop_name}
                  style={{ width: "100%", height: "100%", objectFit: "cover" }}
                />
              ) : (
                <Store size={24} color="var(--color-primary)" />
              )}
            </div>
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                <h1 className="panel-title" style={{ margin: 0 }}>
                  {tr("বিক্রেতা ড্যাশবোর্ড", "Seller Dashboard")}
                </h1>
                {seller?.profile_completion && (
                  <CompletionRing
                    percentage={completionPct}
                    label={`${fmtDigits(completionPct)}%`}
                  />
                )}
              </div>
              {seller && (() => {
                const st = seller.seller_status;
                const appliedAgeHrs = seller.applied_at
                  ? (Date.now() - new Date(seller.applied_at).getTime()) / 3600000
                  : 0;
                const friendlyStatus =
                  st === "APPROVED"
                    ? tr("অনুমোদিত (Approved)", "Approved")
                    : st === "REJECTED"
                    ? tr("প্রত্যাখ্যাত (Denied)", "Denied / Rejected")
                    : st === "SUSPENDED"
                    ? tr("স্থগিত (Suspended)", "Suspended")
                    : appliedAgeHrs >= 48
                    ? tr("বিলম্বিত রিভিউ (Delayed)", "Pending — Delayed (>48h)")
                    : tr("প্রক্রিয়াধীন (Processing)", "Pending — Processing");
                return (
                  <p style={{ color: "var(--color-text-muted)", fontSize: "0.9rem", marginTop: 4 }}>
                    <strong>{seller.shop_name}</strong> ({seller.business_type}) ·{" "}
                    <span className={`status-pill ${st.toLowerCase()}`}>
                      {friendlyStatus}
                    </span>
                  </p>
                );
              })()}
            </div>
          </div>
          <button type="button" className="btn-outline" onClick={() => onNavigate("store")}>
            {tr("← মার্কেটে ফিরুন", "← Back to Store")}
          </button>
        </div>

        {/* নেভিগেশন ট্যাব সবার উপরে সাজানো */}
        <div className="panel-tabs" style={{ marginBottom: 16 }}>
          {[
            {
              id: "overview",
              label: tr("শপ প্রোফাইল ও KYC", "Shop Profile & KYC"),
              icon: Store,
              badge: warnings.length,
            },
            {
              id: "products",
              label: tr("পণ্যসমূহ", "Products"),
              icon: Package,
              badge: products.filter((p) => p.status === "DRAFT").length,
            },
            { id: "inventory", label: tr("স্টক ম্যানেজমেন্ট", "Inventory"), icon: Boxes, badge: 0 },
            {
              id: "orders",
              label: tr("সেলার অর্ডার", "Seller Orders"),
              icon: ShoppingBag,
              badge: orders.filter((o) => !["DELIVERED", "CANCELLED"].includes(o.status)).length,
            },
            { id: "earnings", label: tr("কমিশন ও আয়", "Commissions & Earnings"), icon: Percent, badge: 0 },
            {
              id: "chat",
              label: tr("মেসেজ / চ্যাট", "Messages"),
              icon: MessageSquare,
              badge: 0,
            },
            {
              id: "wallet",
              label: tr("ওয়ালেট ও পেআউট", "Wallet & Payouts"),
              icon: Wallet,
              badge: payouts.filter((p) => p.status === "PENDING" || p.status === "APPROVED").length,
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                className={`panel-tab ${tab === item.id ? "active" : ""}`}
                onClick={() => {
                  setTab(item.id);
                  if (item.id !== "products") setShowAddProduct(false);
                }}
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

        {/* সংক্ষিপ্ত KPI কার্ড */}
        <div className="kpi-grid">
          <div className="kpi-card">
            <div className="kpi-label">{tr("মোট পণ্য", "Total Products")}</div>
            <div className="kpi-value">{fmtDigits(products.length)}</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">{tr("প্রাপ্ত অর্ডার", "Orders Received")}</div>
            <div className="kpi-value">{fmtDigits(orders.length)}</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">{tr("উত্তোলনযোগ্য ব্যালেন্স", "Available Balance")}</div>
            <div className="kpi-value accent">{fmtMoney(wallet?.available_balance || 0)}</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-label">{tr("পেন্ডিং ব্যালেন্স", "Pending Balance")}</div>
            <div className="kpi-value">{fmtMoney(wallet?.pending_balance || 0)}</div>
          </div>
        </div>

        {/* ===================== TAB: OVERVIEW (SHOP PROFILE & KYC) ===================== */}
        {tab === "overview" && (
          <>
            {warnings.length > 0 && (() => {
              const filteredWarnings = sortByTime(
                warnings.filter((w) =>
                  matchSearch(warningSearch, [w.warning_type, w.message])
                ),
                getSort("warnings")
              );
              const warnLimit = getLimit("warnings");
              return (
                <div className="panel-card" style={{ borderColor: "#fdba74", background: "#fff7ed" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 10 }}>
                    <h3 style={{ color: "#9a3412", margin: 0 }}>
                      {tr(
                        `ম্যানেজারের মন্তব্য ও সতর্কবার্তা (${fmtDigits(warnings.length)})`,
                        `Manager Remarks & Warnings (${warnings.length})`
                      )}
                    </h3>
                    <SearchInput
                      value={warningSearch}
                      onChange={setWarningSearch}
                      placeholder={tr("মন্তব্য বা ধরণ খুঁজুন...", "Search remark or type...")}
                    />
                    <TimeSortSelect
                      value={getSort("warnings")}
                      onChange={(v) => setSort("warnings", v)}
                      isBn={isBn}
                    />
                  </div>
                  <div className="list-stack">
                    {filteredWarnings.slice(0, warnLimit).map((w) => (
                      <div key={w.id} className="list-row-card" style={{ background: "#fff" }}>
                        <div>
                          <span className={`status-pill ${w.warning_type === "WARNING" ? "suspended" : "pending"}`}>
                            {w.warning_type}
                          </span>
                          <div style={{ marginTop: 4, fontSize: "0.9rem" }}>{w.message}</div>
                        </div>
                        <span className="numeric" style={{ fontSize: "0.78rem", color: "var(--color-text-subtle)" }}>
                          {new Date(w.created_at).toLocaleString(isBn ? "bn-BD" : "en-US")}
                        </span>
                      </div>
                    ))}
                  </div>
                  <SeeMoreBar
                    total={filteredWarnings.length}
                    visible={warnLimit}
                    onMore={() => showMore("warnings")}
                    onReset={() => resetLimit("warnings")}
                    tr={tr}
                    fmtDigits={fmtDigits}
                  />
                </div>
              );
            })()}

            <div className="form-grid">
              <div className="panel-card">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, marginBottom: 14, flexWrap: "wrap" }}>
                  <h3 style={{ margin: 0 }}>{tr("শপ প্রোফাইল তথ্য", "Shop Profile Details")}</h3>
                  {!editingProfile ? (
                    <button
                      type="button"
                      className="btn-primary"
                      style={{ height: 36, fontSize: "0.84rem", display: "inline-flex", alignItems: "center", gap: 6 }}
                      onClick={() => setEditingProfile(true)}
                    >
                      <Pencil size={14} />
                      <span>{tr("এডিট করুন", "Edit Profile")}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn-outline"
                      style={{ height: 36, fontSize: "0.84rem" }}
                      onClick={() => setEditingProfile(false)}
                    >
                      {tr("বাতিল", "Cancel")}
                    </button>
                  )}
                </div>

                {!editingProfile ? (
                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 14 }}>
                      <div style={{ width: 68, height: 68, borderRadius: "50%", overflow: "hidden", border: "2px solid var(--color-border)", background: "var(--color-bg)", display: "grid", placeItems: "center", flexShrink: 0 }}>
                        {seller?.profile_image_url ? (
                          <img src={seller.profile_image_url} alt={seller.shop_name} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                        ) : (
                          <Store size={26} color="var(--color-text-subtle)" />
                        )}
                      </div>
                      <div>
                        <strong style={{ fontSize: "1.05rem" }}>{seller?.shop_name || "—"}</strong>
                        <div style={{ fontSize: "0.84rem", color: "var(--color-text-muted)" }}>
                          {seller?.business_type || "INDIVIDUAL"}
                        </div>
                      </div>
                    </div>

                    <div className="detail-grid" style={{ gridTemplateColumns: "1fr" }}>
                      <div className="detail-box">
                        <div className="detail-label">{tr("পিকআপ ঠিকানা", "Pickup Address")}</div>
                        <div className="detail-value" style={{ fontSize: "0.9rem" }}>
                          {selectedPickupAddress
                            ? `${selectedPickupAddress.full_name} · ${selectedPickupAddress.phone} — ${selectedPickupAddress.street_address}, ${selectedPickupAddress.area ? `${selectedPickupAddress.area}, ` : ""}${selectedPickupAddress.district}`
                            : tr("⚠ এখনো পিকআপ ঠিকানা যোগ করা হয়নি (এডিট বাটনে ক্লিক করে যোগ করুন)", "⚠ No pickup address set yet (click Edit Profile to add)")}
                        </div>
                      </div>
                      <div className="detail-box">
                        <div className="detail-label">{tr("দোকানের বিবরণ", "Shop Description")}</div>
                        <div className="detail-value" style={{ fontSize: "0.9rem", fontWeight: 400 }}>
                          {seller?.shop_description || tr("কোনো বিবরণ যুক্ত করা হয়নি।", "No description added yet.")}
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      try {
                        await sellersApi.updateMe({
                          ...shopForm,
                          business_address: shopForm.business_address || null,
                        });
                        setEditingProfile(false);
                        await loadData();
                        onNotify(tr("দোকানের তথ্য আপডেট হয়েছে!", "Shop details updated!"), "success");
                      } catch (err) {
                        onNotify(err.message, "info");
                      }
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 14, flexWrap: "wrap" }}>
                      <div style={{ width: 68, height: 68, borderRadius: "50%", overflow: "hidden", border: "2px solid var(--color-border)", background: "var(--color-bg)", display: "grid", placeItems: "center", flexShrink: 0 }}>
                        {seller?.profile_image_url ? (
                          <img src={seller.profile_image_url} alt={seller.shop_name} style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                        ) : (
                          <Camera size={22} color="var(--color-text-subtle)" />
                        )}
                      </div>
                      <div>
                        <input
                          id="seller-avatar-upload"
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          style={{ display: "none" }}
                          onChange={handleAvatarChange}
                        />
                        <label htmlFor="seller-avatar-upload" className="btn-outline" style={{ cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 6 }}>
                          <Camera size={15} />
                          <span>
                            {avatarUploading
                              ? tr("আপলোড হচ্ছে...", "Uploading...")
                              : seller?.profile_image_url
                                ? tr("ছবি পরিবর্তন করুন", "Change Photo")
                                : tr("প্রোফাইল ছবি আপলোড", "Upload Photo")}
                          </span>
                        </label>
                        <div style={{ fontSize: "0.74rem", color: "var(--color-text-subtle)", marginTop: 4 }}>
                          {tr("JPG, PNG বা WEBP · সর্বোচ্চ ৪ MB", "JPG, PNG, or WEBP · Max 4 MB")}
                        </div>
                      </div>
                    </div>

                    <div className="form-field">
                      <label>{tr("দোকানের নাম", "Shop Name")}</label>
                      <input required value={shopForm.shop_name} onChange={(e) => setShopForm({ ...shopForm, shop_name: e.target.value })} />
                    </div>
                    <div className="form-field">
                      <label>{tr("ব্যবসার ধরণ", "Business Type")}</label>
                      <select value={shopForm.business_type} onChange={(e) => setShopForm({ ...shopForm, business_type: e.target.value })}>
                        <option value="INDIVIDUAL">Individual</option>
                        <option value="SHOP">Shop</option>
                        <option value="PHARMACY">Pharmacy</option>
                        <option value="ORGANIZATION">Organization</option>
                      </select>
                    </div>
                    <div className="form-field">
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginBottom: 4 }}>
                        <label style={{ margin: 0 }}>{tr("পিকআপ ঠিকানা * (বাধ্যতামূলক)", "Pickup Address * (Required)")}</label>
                        <button
                          type="button"
                          onClick={() => setShowPickupForm((prev) => !prev)}
                          style={{ border: "none", background: "none", color: "var(--color-primary)", fontWeight: 700, fontSize: "0.78rem", cursor: "pointer" }}
                        >
                          {showPickupForm ? tr("বন্ধ করুন", "Cancel") : tr("+ নতুন পিকআপ ঠিকানা যোগ", "+ Add Pickup Address")}
                        </button>
                      </div>
                      <select value={shopForm.business_address} onChange={(e) => setShopForm({ ...shopForm, business_address: e.target.value })}>
                        <option value="">{tr("পিকআপ ঠিকানা নির্বাচন করুন (বাধ্যতামূলক)", "Select a pickup address (required)")}</option>
                        {addresses.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.full_name} — {a.district} ({a.address_type})
                          </option>
                        ))}
                      </select>
                      {showPickupForm && (
                        <div style={{ marginTop: 10, padding: 12, borderRadius: 10, border: "1px solid var(--color-primary)", background: "var(--color-primary-tint)" }}>
                          <div className="form-grid" style={{ marginBottom: 8 }}>
                            <div className="form-field" style={{ marginBottom: 0 }}>
                              <label style={{ fontSize: "0.76rem" }}>{tr("দোকান / প্রেরকের নাম *", "Contact / Shop Name *")}</label>
                              <input value={pickupForm.full_name} onChange={(e) => setPickupForm({ ...pickupForm, full_name: e.target.value })} placeholder={seller?.shop_name || ""} />
                            </div>
                            <div className="form-field" style={{ marginBottom: 0 }}>
                              <label style={{ fontSize: "0.76rem" }}>{tr("পিকআপ ফোন *", "Pickup Phone *")}</label>
                              <BdPhoneInput value={pickupForm.phone} onChange={(val) => setPickupForm({ ...pickupForm, phone: val })} />
                            </div>
                          </div>
                          <div className="form-grid" style={{ marginBottom: 8 }}>
                            <div className="form-field" style={{ marginBottom: 0 }}>
                              <label style={{ fontSize: "0.76rem" }}>{tr("জেলা *", "District *")}</label>
                              <input value={pickupForm.district} onChange={(e) => setPickupForm({ ...pickupForm, district: e.target.value })} />
                            </div>
                            <div className="form-field" style={{ marginBottom: 0 }}>
                              <label style={{ fontSize: "0.76rem" }}>{tr("এলাকা", "Area")}</label>
                              <input value={pickupForm.area} onChange={(e) => setPickupForm({ ...pickupForm, area: e.target.value })} placeholder={tr("যেমন: মিরপুর-১০", "e.g. Mirpur-10")} />
                            </div>
                          </div>
                          <div className="form-field" style={{ marginBottom: 10 }}>
                            <label style={{ fontSize: "0.76rem" }}>{tr("বিস্তারিত পিকআপ ঠিকানা *", "Street Pickup Address *")}</label>
                            <input value={pickupForm.street_address} onChange={(e) => setPickupForm({ ...pickupForm, street_address: e.target.value })} placeholder={tr("দোকান/বাসা, রোড নম্বর", "Shop/House, Road number")} />
                          </div>
                          <button type="button" className="btn-primary" style={{ height: 36 }} disabled={savingPickup} onClick={handleSaveInlinePickup}>
                            {savingPickup ? tr("সংরক্ষণ হচ্ছে...", "Saving...") : tr("পিকআপ ঠিকানা সেভ ও যুক্ত করুন", "Save & Set Pickup Address")}
                          </button>
                        </div>
                      )}
                    </div>
                    <div className="form-field">
                      <label>{tr("বিবরণ", "Description")}</label>
                      <textarea rows={3} value={shopForm.shop_description} onChange={(e) => setShopForm({ ...shopForm, shop_description: e.target.value })} />
                    </div>
                    <div style={{ display: "flex", gap: 8 }}>
                      <button type="submit" className="btn-primary">{tr("সংরক্ষণ করুন", "Save Changes")}</button>
                      <button type="button" className="btn-outline" onClick={() => setEditingProfile(false)}>{tr("বাতিল", "Cancel")}</button>
                    </div>
                  </form>
                )}
              </div>

              <SellerKycPanel
                seller={seller}
                docs={docs}
                onReload={loadData}
                onNotify={onNotify}
              />
            </div>
          </>
        )}

        {/* ===================== TAB: PRODUCTS (LIST FIRST, ADD BUTTON RIGHT) ===================== */}
        {tab === "products" && (
          <>
            {!showAddProduct ? (() => {
              const filteredProducts = sortByTime(
                products.filter((p) =>
                  matchSearch(productSearch, [p.title, p.status, p.category_name, p.brand, p.price])
                ),
                getSort("products")
              );
              const prodLimit = getLimit("products");
              return (
              <div className="panel-card">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 14 }}>
                  <h3 style={{ margin: 0 }}>
                    {tr("আমার পণ্য তালিকা", "My Product List")} ({fmtDigits(products.length)})
                  </h3>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                    <SearchInput
                      value={productSearch}
                      onChange={setProductSearch}
                      placeholder={tr("পণ্যের নাম বা স্ট্যাটাস খুঁজুন...", "Search product or status...")}
                    />
                    <TimeSortSelect
                      value={getSort("products")}
                      onChange={(v) => setSort("products", v)}
                      isBn={isBn}
                    />
                    <button
                      type="button"
                      className="btn-cta"
                      style={{ display: "inline-flex", alignItems: "center", gap: 6, height: 38 }}
                      onClick={() => setShowAddProduct(true)}
                    >
                      <Plus size={16} />
                      <span>{tr("নতুন পণ্য যোগ করুন", "Add New Product")}</span>
                    </button>
                  </div>
                </div>

                {products.length === 0 ? (
                  <div className="empty-state">
                    <p>{tr("এখনো কোনো পণ্য যোগ করা হয়নি।", "No products added yet.")}</p>
                    <button type="button" className="btn-primary" onClick={() => setShowAddProduct(true)}>
                      <Plus size={15} /> {tr("প্রথম পণ্য যোগ করুন", "Add Your First Product")}
                    </button>
                  </div>
                ) : filteredProducts.length === 0 ? (
                  <p style={{ color: "var(--color-text-muted)" }}>
                    {tr("সার্চের সাথে মিলিয়ে কোনো পণ্য পাওয়া যায়নি।", "No products match your search.")}
                  </p>
                ) : (
                  <>
                    <div className="table-wrap">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>{tr("পণ্য", "Product")}</th>
                            <th>{tr("মূল্য", "Price")}</th>
                            <th>{tr("স্টক", "Stock")}</th>
                            <th>{tr("স্ট্যাটাস", "Status")}</th>
                            <th>{tr("অ্যাকশন", "Action")}</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredProducts.slice(0, prodLimit).map((p) => (
                            <tr key={p.id}>
                              <td>
                                <strong>{p.title}</strong>
                                <div style={{ fontSize: "0.76rem", color: "var(--color-text-subtle)" }}>
                                  {tr("ছবি:", "Photos:")} {fmtDigits(p.images?.length || 0)}/{fmtDigits(4)}
                                  {p.created_at && (
                                    <> · <span className="numeric">{fmtDateTime(p.created_at, isBn)}</span></>
                                  )}
                                </div>
                              </td>
                              <td className="numeric">
                                {p.is_free || Number(p.price) === 0 ? (
                                  <div>
                                    <span className="status-pill verified" style={{ fontSize: "0.7rem" }}>
                                      {tr("ফ্রি (ডেলিভারি শুধু)", "FREE")}
                                    </span>
                                    {p.original_price && Number(p.original_price) > 0 && (
                                      <div style={{ fontSize: "0.72rem", textDecoration: "line-through", color: "var(--color-text-subtle)" }}>
                                        {fmtMoney(p.original_price)}
                                      </div>
                                    )}
                                  </div>
                                ) : (
                                  <div>
                                    <strong>{fmtMoney(p.price)}</strong>
                                    {p.original_price && Number(p.original_price) > Number(p.price) && (
                                      <div style={{ fontSize: "0.72rem", color: "#15803d", fontWeight: 700 }}>
                                        <span style={{ textDecoration: "line-through", color: "var(--color-text-subtle)", marginRight: 4, fontWeight: 400 }}>
                                          {fmtMoney(p.original_price)}
                                        </span>
                                        -{fmtDigits(p.discount_percent)}%
                                      </div>
                                    )}
                                  </div>
                                )}
                              </td>
                              <td className="numeric">{fmtDigits(p.available_quantity)}</td>
                              <td><span className={`status-pill ${p.status.toLowerCase()}`}>{p.status}</span></td>
                              <td>
                                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                                  <button
                                    type="button"
                                    className="btn-outline"
                                    style={{ height: 32, fontSize: "0.8rem" }}
                                    onClick={() => {
                                      setPricingProduct(p);
                                      setPricingForm({
                                        is_free: Boolean(p.is_free || Number(p.price) === 0),
                                        price: Number(p.price) > 0 ? String(p.price) : "",
                                        original_price: p.original_price ? String(p.original_price) : "",
                                      });
                                    }}
                                  >
                                    {tr("দাম / ছাড়", "Price / Free")}
                                  </button>
                                  <button
                                    type="button"
                                    className="btn-outline"
                                    style={{ height: 32, fontSize: "0.8rem" }}
                                    onClick={() => {
                                      setExistingSlotFiles({});
                                      setUploadingForId(uploadingForId === p.id ? null : p.id);
                                    }}
                                  >
                                    {tr("ছবি যোগ", "Add Photos")}
                                  </button>
                                  {p.status === "DRAFT" && (
                                    <button
                                      type="button"
                                      className="btn-primary"
                                      style={{ height: 32, fontSize: "0.8rem" }}
                                      onClick={async () => {
                                        const kycMissing = seller?.kyc_missing || [];
                                        if (kycMissing.length > 0) {
                                          onNotify(
                                            tr(
                                              "পণ্য অনুমোদনের জন্য পাঠাতে আগে সম্পূর্ণ KYC পূরণ করুন।",
                                              "Please complete full KYC before submitting products for review."
                                            ),
                                            "info"
                                          );
                                          setShowKycModal(true);
                                          return;
                                        }
                                        try {
                                          await productsApi.submit(p.id);
                                          loadData();
                                          onNotify(
                                            tr("রিভিউয়ের জন্য জমা দেওয়া হয়েছে!", "Submitted for manager review!"),
                                            "success"
                                          );
                                        } catch (err) {
                                          onNotify(err.message, "info");
                                          if (err.data?.kyc_required) setShowKycModal(true);
                                        }
                                      }}
                                    >
                                      {tr("রিভিউতে পাঠান", "Submit for Review")}
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <SeeMoreBar
                      total={filteredProducts.length}
                      visible={prodLimit}
                      onMore={() => showMore("products")}
                      onReset={() => resetLimit("products")}
                      tr={tr}
                      fmtDigits={fmtDigits}
                    />
                  </>
                )}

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
                      <h4>"{target.title}" — {tr("ছবি আপলোড / পরিবর্তন করুন", "Upload / Update Photos")}</h4>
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
                        <button type="button" className="btn-primary" onClick={() => handleUploadExistingImages(target)}>
                          {tr("আপলোড সম্পন্ন করুন", "Upload Photos")}
                        </button>
                        <button type="button" className="btn-outline" onClick={() => setUploadingForId(null)}>
                          {tr("বন্ধ করুন", "Close")}
                        </button>
                      </div>
                    </div>
                  );
                })()}
              </div>
              );
            })() : (
              <form onSubmit={handleCreateProduct} className="panel-card">
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 14 }}>
                  <h3 style={{ margin: 0 }}>{tr("নতুন পণ্য যোগ করুন", "Add New Product")}</h3>
                  <button
                    type="button"
                    className="btn-outline"
                    style={{ height: 36 }}
                    onClick={() => setShowAddProduct(false)}
                  >
                    {tr("← আমার পণ্য তালিকায় ফিরুন", "← Back to Product List")}
                  </button>
                </div>

                {seller?.seller_status !== "APPROVED" && (
                  <div className="form-error">
                    {tr(
                      "পণ্য তৈরি করতে ম্যানেজার কর্তৃক সেলার অ্যাকাউন্ট APPROVED হতে হবে।",
                      "Your seller account must be APPROVED by a manager before creating products."
                    )}
                  </div>
                )}
                {!seller?.business_address && (
                  <div
                    className="form-error"
                    style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 10 }}
                  >
                    <span>
                      {tr(
                        "পণ্য যোগ করতে অবশ্যই আপনার শপের পিকআপ ঠিকানা যোগ করতে হবে।",
                        "You must add your shop pickup address before you can add products."
                      )}
                    </span>
                    <button
                      type="button"
                      className="btn-primary"
                      style={{ height: 34, fontSize: "0.8rem" }}
                      onClick={() => {
                        setShowAddProduct(false);
                        setTab("overview");
                        setEditingProfile(true);
                        setShowPickupForm(true);
                        window.scrollTo({ top: 0, behavior: "smooth" });
                      }}
                    >
                      {tr("পিকআপ ঠিকানা যোগ করুন →", "Add Pickup Address →")}
                    </button>
                  </div>
                )}

                <div className="form-grid-3">
                  <div className="form-field">
                    <label>{tr("পণ্যের ধরণ", "Product Type")}</label>
                    <select value={prodType} onChange={(e) => setProdType(e.target.value)}>
                      <option value="GENERAL">{tr("সাধারণ / সেকেন্ড-হ্যান্ড", "General / Second-Hand")}</option>
                      <option value="BOOK">{tr("বই (Book Details)", "Book Details")}</option>
                      <option value="MEDICINE">{tr("ওষুধ (Medicine Safety)", "Medicine Safety")}</option>
                      <option value="CLOTHING">{tr("কাপড় (Clothing Details)", "Clothing Details")}</option>
                    </select>
                  </div>
                  <div className="form-field">
                    <label>{tr("সাব-ক্যাটাগরি *", "Subcategory *")}</label>
                    <select required value={prodForm.subcategory} onChange={(e) => setProdForm({ ...prodForm, subcategory: e.target.value })}>
                      {subcategories.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.category_name} / {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="form-field">
                    <label>{tr("কন্ডিশন", "Condition")}</label>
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
                    <label>{tr("পণ্যের নাম *", "Product Title *")}</label>
                    <input required value={prodForm.title} onChange={(e) => setProdForm({ ...prodForm, title: e.target.value })} />
                  </div>
                  <div className="form-field">
                    <label>{tr("বিক্রয় মূল্য (৳) *", "Selling Price (৳) *")}</label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      required={!prodForm.is_free}
                      disabled={prodForm.is_free}
                      value={prodForm.is_free ? "0" : prodForm.price}
                      onChange={(e) => setProdForm({ ...prodForm, price: e.target.value })}
                    />
                  </div>
                  <div className="form-field">
                    <label>{tr("প্রাথমিক স্টক", "Initial Stock")}</label>
                    <input type="number" min="0" value={prodForm.initial_stock} onChange={(e) => setProdForm({ ...prodForm, initial_stock: e.target.value })} />
                  </div>
                </div>

                {/* ডিসকাউন্ট ও ফ্রি গিভঅ্যাওয়ে অপশন */}
                <div
                  style={{
                    background: prodForm.is_free ? "#ecfdf5" : "#f8fafc",
                    border: `1px solid ${prodForm.is_free ? "#6ee7b7" : "var(--color-border)"}`,
                    borderRadius: 12,
                    padding: "12px 14px",
                    marginBottom: 14,
                    display: "flex",
                    flexDirection: "column",
                    gap: 10,
                  }}
                >
                  <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer", fontWeight: 700, fontSize: "0.88rem", color: prodForm.is_free ? "#065f46" : "var(--color-text)" }}>
                    <input
                      type="checkbox"
                      checked={Boolean(prodForm.is_free)}
                      onChange={(e) =>
                        setProdForm((prev) => ({
                          ...prev,
                          is_free: e.target.checked,
                          original_price:
                            e.target.checked && !prev.original_price && prev.price
                              ? prev.price
                              : prev.original_price,
                        }))
                      }
                    />
                    <span>
                      {tr(
                        "পণ্যটি বিনামূল্যে (FREE) দিন — ক্রেতা শুধু ডেলিভারি চার্জ দিয়ে নিতে পারবেন",
                        "Make this item FREE — customer pays delivery charge only"
                      )}
                    </span>
                  </label>

                  <div className="form-field" style={{ marginBottom: 0, maxWidth: 320 }}>
                    <label style={{ fontSize: "0.78rem" }}>
                      {tr("পূর্বের মূল্য / ছাড়ের আগের দাম (ঐচ্ছিক, ৳)", "Original Price before Discount (Optional, ৳)")}
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      placeholder="e.g. 500"
                      value={prodForm.original_price}
                      onChange={(e) => setProdForm({ ...prodForm, original_price: e.target.value })}
                    />
                    {!prodForm.is_free &&
                      Number(prodForm.original_price) > Number(prodForm.price) &&
                      Number(prodForm.price) > 0 && (
                        <div style={{ fontSize: "0.76rem", color: "#15803d", fontWeight: 700, marginTop: 4 }}>
                          {tr(
                            `ছাড় দেখাবে: -${fmtDigits(Math.round(((Number(prodForm.original_price) - Number(prodForm.price)) / Number(prodForm.original_price)) * 100))}%`,
                            `Discount badge: -${Math.round(((Number(prodForm.original_price) - Number(prodForm.price)) / Number(prodForm.original_price)) * 100)}%`
                          )}
                        </div>
                      )}
                  </div>
                </div>
                <div className="form-field">
                  <label>{tr("বিবরণ *", "Description *")}</label>
                  <textarea rows={2} required value={prodForm.description} onChange={(e) => setProdForm({ ...prodForm, description: e.target.value })} />
                </div>

                {prodType === "BOOK" && (
                  <div className="form-field" style={{ maxWidth: 320 }}>
                    <label>{tr("লেখকের নাম *", "Author Name *")}</label>
                    <input required value={prodForm.author} onChange={(e) => setProdForm({ ...prodForm, author: e.target.value })} />
                  </div>
                )}
                {prodType === "MEDICINE" && (
                  <div className="form-grid-3">
                    <div className="form-field">
                      <label>{tr("জেনেরিক নাম *", "Generic Name *")}</label>
                      <input required value={prodForm.generic_name} onChange={(e) => setProdForm({ ...prodForm, generic_name: e.target.value })} />
                    </div>
                    <div className="form-field">
                      <label>{tr("প্রস্তুতকারক *", "Manufacturer *")}</label>
                      <input required value={prodForm.manufacturer} onChange={(e) => setProdForm({ ...prodForm, manufacturer: e.target.value })} />
                    </div>
                    <div className="form-field">
                      <label>{tr("ব্যাচ নম্বর *", "Batch Number *")}</label>
                      <input required value={prodForm.batch_number} onChange={(e) => setProdForm({ ...prodForm, batch_number: e.target.value })} />
                    </div>
                    <div className="form-field">
                      <label>{tr("মেয়াদোত্তীর্ণের তারিখ *", "Expiry Date *")}</label>
                      <input type="date" required value={prodForm.expiry_date} onChange={(e) => setProdForm({ ...prodForm, expiry_date: e.target.value })} />
                    </div>
                    <div className="form-field">
                      <label>{tr("প্রতি পাতায় সংখ্যা (ট্যাবলেট/ক্যাপসুল)", "Units per Strip")}</label>
                      <input
                        type="number"
                        min="1"
                        placeholder="10"
                        value={prodForm.units_per_strip}
                        onChange={(e) => setProdForm({ ...prodForm, units_per_strip: e.target.value })}
                      />
                    </div>
                    <div className="form-field">
                      <label>{tr("একক দাম (প্রতি পিস ৳)", "Unit Price (৳ / piece)")}</label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        placeholder="2.00"
                        value={prodForm.unit_price}
                        onChange={(e) => {
                          const u = e.target.value;
                          const n = Number(prodForm.units_per_strip || 0);
                          setProdForm({
                            ...prodForm,
                            unit_price: u,
                            strip_price: u && n > 0 ? (Number(u) * n).toFixed(2) : prodForm.strip_price,
                          });
                        }}
                      />
                    </div>
                    <div className="form-field">
                      <label>{tr("পাতার দাম (স্ট্রিপ ৳)", "Strip Price (৳ / strip)")}</label>
                      <input
                        type="number"
                        min="0"
                        step="0.01"
                        placeholder="20.00"
                        value={prodForm.strip_price}
                        onChange={(e) => {
                          const s = e.target.value;
                          const n = Number(prodForm.units_per_strip || 0);
                          setProdForm({
                            ...prodForm,
                            strip_price: s,
                            unit_price: s && n > 0 ? (Number(s) / n).toFixed(2) : prodForm.unit_price,
                          });
                        }}
                      />
                    </div>
                    <label style={{ display: "flex", gap: 8, alignItems: "center" }}>
                      <input type="checkbox" checked={prodForm.prescription_required} onChange={(e) => setProdForm({ ...prodForm, prescription_required: e.target.checked })} />
                      <span>{tr("প্রেসক্রিপশন আবশ্যক", "Prescription Required")}</span>
                    </label>
                  </div>
                )}
                {prodType === "CLOTHING" && (
                  <div className="form-grid-3">
                    <div className="form-field">
                      <label>{tr("সাইজ", "Size")}</label>
                      <input value={prodForm.size} onChange={(e) => setProdForm({ ...prodForm, size: e.target.value })} />
                    </div>
                    <div className="form-field">
                      <label>{tr("রঙ", "Color")}</label>
                      <input value={prodForm.color} onChange={(e) => setProdForm({ ...prodForm, color: e.target.value })} />
                    </div>
                    <div className="form-field">
                      <label>{tr("উপাদান", "Material")}</label>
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

                {/* শেষ ধাপ: KYC সম্পূর্ণতা যাচাই (সম্পূর্ণ না হলে অনুমোদনের জন্য আবেদন করা যাবে না) */}
                {(() => {
                  const kycMissing = seller?.kyc_missing || [];
                  const kycComplete = kycMissing.length === 0;
                  return (
                    <>
                      <div
                        style={{
                          marginTop: 14,
                          marginBottom: 14,
                          padding: "12px 14px",
                          borderRadius: 12,
                          border: `1.5px solid ${kycComplete ? "#6ee7b7" : "#fcd34d"}`,
                          background: kycComplete ? "#ecfdf5" : "#fffbeb",
                        }}
                      >
                        {kycComplete ? (
                          <div style={{ display: "flex", alignItems: "center", gap: 8, color: "#065f46", fontWeight: 700, fontSize: "0.88rem" }}>
                            <ShieldCheck size={18} />
                            <span>
                              {tr(
                                "শেষ ধাপ সম্পন্ন: আপনার KYC তথ্য সম্পূর্ণ — এখনই পণ্য অনুমোদনের জন্য আবেদন করতে পারবেন।",
                                "Final Step Ready: Your KYC is complete — you can submit this product for approval now."
                              )}
                            </span>
                          </div>
                        ) : (
                          <div>
                            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, marginBottom: 6 }}>
                              <strong style={{ color: "#92400e", fontSize: "0.9rem", display: "flex", alignItems: "center", gap: 6 }}>
                                <ShieldCheck size={17} />
                                {tr(
                                  "শেষ ধাপ: পণ্য অনুমোদনের জন্য আবেদন করতে KYC সম্পূর্ণ করুন",
                                  "Last Step: Complete KYC before applying for product approval"
                                )}
                              </strong>
                              <button
                                type="button"
                                className="btn-primary"
                                style={{ height: 32, fontSize: "0.78rem", padding: "0 12px" }}
                                onClick={() => setShowKycModal(true)}
                              >
                                {tr("এখনই KYC পূরণ করুন →", "Complete KYC Now →")}
                              </button>
                            </div>
                            <p style={{ margin: "0 0 6px", fontSize: "0.8rem", color: "#92400e" }}>
                              {tr(
                                "KYC সম্পূর্ণ না হলে আপনি শুধু ড্রাফট (Draft) রাখতে পারবেন; ম্যানেজারের কাছে অনুমোদনের আবেদন করতে পারবেন না। যা বাকি আছে:",
                                "Without full KYC you can only save as Draft and cannot submit for manager approval. Missing:"
                              )}
                            </p>
                            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                              {kycMissing.map((m) => (
                                <span
                                  key={m.key}
                                  style={{
                                    background: "#fef3c7",
                                    border: "1px solid #fcd34d",
                                    color: "#92400e",
                                    borderRadius: 99,
                                    padding: "2px 9px",
                                    fontSize: "0.74rem",
                                    fontWeight: 600,
                                  }}
                                >
                                  {isBn ? m.label_bn : m.label_en}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>

                      <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
                        <button
                          type="submit"
                          className="btn-outline"
                          disabled={!seller?.business_address}
                          style={!seller?.business_address ? { opacity: 0.5, cursor: "not-allowed" } : undefined}
                        >
                          {tr("ড্রাফট হিসেবে রাখুন (Draft)", "Save as Draft")}
                        </button>
                        <button
                          type="button"
                          className="btn-cta"
                          disabled={!seller?.business_address || !kycComplete}
                          title={!kycComplete ? tr("প্রথমে সম্পূর্ণ KYC পূরণ করুন", "Complete full KYC first") : undefined}
                          style={
                            !seller?.business_address || !kycComplete
                              ? { opacity: 0.5, cursor: "not-allowed" }
                              : undefined
                          }
                          onClick={() => handleCreateProduct(null, true)}
                        >
                          {tr("তৈরি ও অনুমোদনের জন্য আবেদন করুন", "Create & Submit for Approval")}
                        </button>
                        <button type="button" className="btn-outline" onClick={() => setShowAddProduct(false)}>
                          {tr("বাতিল", "Cancel")}
                        </button>
                      </div>
                    </>
                  );
                })()}
              </form>
            )}
          </>
        )}

        {/* ===================== TAB: INVENTORY ===================== */}
        {tab === "inventory" && (() => {
          const filteredInv = sortByTime(
            inventory.filter((inv) =>
              matchSearch(inventorySearch, [inv.product_title, inv.available_quantity, inv.reserved_quantity])
            ),
            getSort("inventory")
          );
          const invLimit = getLimit("inventory");
          return (
            <div className="panel-card">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 14 }}>
                <h3 style={{ margin: 0 }}>{tr("স্টক ম্যানেজমেন্ট", "Stock Management")} ({fmtDigits(inventory.length)})</h3>
                <SearchInput
                  value={inventorySearch}
                  onChange={setInventorySearch}
                  placeholder={tr("পণ্যের নাম খুঁজুন...", "Search product name...")}
                />
                <TimeSortSelect
                  value={getSort("inventory")}
                  onChange={(v) => setSort("inventory", v)}
                  isBn={isBn}
                />
              </div>
              <div className="list-stack">
                {filteredInv.slice(0, invLimit).map((inv) => (
                  <div key={inv.id} className="list-row-card">
                    <div>
                      <strong>{inv.product_title}</strong>
                      <div style={{ fontSize: "0.85rem", color: "var(--color-text-muted)" }}>
                        {tr("উপলব্ধ:", "Available:")} <strong>{fmtDigits(inv.available_quantity)}</strong> ·{" "}
                        {tr("রিজার্ভড:", "Reserved:")} {fmtDigits(inv.reserved_quantity)} ·{" "}
                        {tr("বিক্রিত:", "Sold:")} {fmtDigits(inv.sold_quantity)}
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                      <input
                        type="number"
                        style={{ width: 90, height: 36, borderRadius: 8, border: "1px solid var(--color-border)", padding: "0 10px" }}
                        placeholder={tr("+5 বা -2", "+5 or -2")}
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
                            onNotify(tr("স্টক আপডেট হয়েছে!", "Stock updated!"), "success");
                          } catch (err) {
                            onNotify(err.message, "info");
                          }
                        }}
                      >
                        {tr("আপডেট", "Update")}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <SeeMoreBar
                total={filteredInv.length}
                visible={invLimit}
                onMore={() => showMore("inventory")}
                onReset={() => resetLimit("inventory")}
                tr={tr}
                fmtDigits={fmtDigits}
              />
            </div>
          );
        })()}

        {/* ===================== TAB: ORDERS ===================== */}
        {tab === "orders" && (() => {
          const filteredOrders = sortByTime(
            orders.filter((so) =>
              matchSearch(orderSearch, [so.order_number, so.status, so.subtotal, so.seller_earning])
            ),
            getSort("orders")
          );
          const orderLimit = getLimit("orders");
          return (
            <div className="panel-card">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 14 }}>
                <h3 style={{ margin: 0 }}>{tr("প্রাপ্ত সাব-অর্ডার", "Received Sub-Orders")} ({fmtDigits(orders.length)})</h3>
                <SearchInput
                  value={orderSearch}
                  onChange={setOrderSearch}
                  placeholder={tr("অর্ডার # বা স্ট্যাটাস খুঁজুন...", "Search order # or status...")}
                />
                <TimeSortSelect
                  value={getSort("orders")}
                  onChange={(v) => setSort("orders", v)}
                  isBn={isBn}
                />
              </div>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>{tr("অর্ডার #", "Order #")}</th>
                      <th>{tr("তারিখ ও সময়", "Date & Time")}</th>
                      <th>{tr("সাব-মোট", "Subtotal")}</th>
                      <th>{tr("কমিশন (১০%)", "Commission (10%)")}</th>
                      <th>{tr("আপনার আয়", "Your Earning")}</th>
                      <th>{tr("স্ট্যাটাস", "Status")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredOrders.slice(0, orderLimit).map((so) => (
                      <tr key={so.id}>
                        <td className="numeric"><strong>{so.order_number}</strong></td>
                        <td className="numeric" style={{ fontSize: "0.78rem", color: "var(--color-text-muted)", whiteSpace: "nowrap" }}>
                          {fmtDateTime(so.created_at, isBn)}
                        </td>
                        <td className="numeric">{fmtMoney(so.subtotal)}</td>
                        <td className="numeric">{fmtMoney(so.commission_amount)}</td>
                        <td className="numeric"><strong>{fmtMoney(so.seller_earning)}</strong></td>
                        <td><span className={`status-pill ${so.status.toLowerCase()}`}>{so.status}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <SeeMoreBar
                total={filteredOrders.length}
                visible={orderLimit}
                onMore={() => showMore("orders")}
                onReset={() => resetLimit("orders")}
                tr={tr}
                fmtDigits={fmtDigits}
              />
            </div>
          );
        })()}

        {/* ===================== TAB: EARNINGS ===================== */}
        {tab === "earnings" && (() => {
          const sumBy = (status, field) =>
            earnings
              .filter((e) => e.status === status)
              .reduce((acc, e) => acc + Number(e[field] || 0), 0);
          const settledEarn = sumBy("SETTLED", "seller_earning");
          const settledComm = sumBy("SETTLED", "commission_amount");
          const pendingEarn = sumBy("PENDING", "seller_earning");
          const pendingComm = sumBy("PENDING", "commission_amount");
          const reversedEarn = sumBy("REVERSED", "seller_earning");
          const filteredEarnings = sortByTime(
            earnings.filter((e) =>
              matchSearch(earningSearch, [e.status, e.sale_amount, e.rate_snapshot, e.commission_amount, e.seller_earning])
            ),
            getSort("earnings")
          );
          const earnLimit = getLimit("earnings");
          return (
            <div className="panel-card">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 10, flexWrap: "wrap", marginBottom: 14 }}>
                <h3 style={{ margin: 0 }}>{tr("কমিশন ও আয় ইতিহাস", "Commission & Earnings History")} ({fmtDigits(earnings.length)})</h3>
                <SearchInput
                  value={earningSearch}
                  onChange={setEarningSearch}
                  placeholder={tr("স্ট্যাটাস, বিক্রয় বা আয় খুঁজুন...", "Search status, sale, earning...")}
                />
                <TimeSortSelect
                  value={getSort("earnings")}
                  onChange={(v) => setSort("earnings", v)}
                  isBn={isBn}
                />
              </div>
              <div className="detail-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", marginBottom: 14 }}>
                <div className="detail-box" style={{ background: "#ecfdf5", borderColor: "#a7f3d0" }}>
                  <div className="detail-label" style={{ color: "#065f46" }}>{tr("নিষ্পত্তি নিট আয় (ডেলিভার্ড)", "Settled Net Earning")}</div>
                  <div className="detail-value numeric" style={{ color: "#065f46" }}>{fmtMoney(settledEarn)}</div>
                  <div style={{ fontSize: "0.74rem", color: "#047857" }}>{tr("কমিশন:", "Commission:")} {fmtMoney(settledComm)}</div>
                </div>
                <div className="detail-box" style={{ background: "#fffbeb", borderColor: "#fde68a" }}>
                  <div className="detail-label" style={{ color: "#92400e" }}>{tr("পেন্ডিং নিট আয় (চলমান)", "Pending Net Earning")}</div>
                  <div className="detail-value numeric" style={{ color: "#92400e" }}>{fmtMoney(pendingEarn)}</div>
                  <div style={{ fontSize: "0.74rem", color: "#b45309" }}>{tr("কমিশন:", "Commission:")} {fmtMoney(pendingComm)}</div>
                </div>
                <div className="detail-box" style={{ background: "#fef2f2", borderColor: "#fecaca" }}>
                  <div className="detail-label" style={{ color: "#991b1b" }}>{tr("বাতিল / রিভার্সড আয়", "Reversed (Cancelled)")}</div>
                  <div className="detail-value numeric" style={{ color: "#991b1b" }}>{fmtMoney(reversedEarn)}</div>
                  <div style={{ fontSize: "0.74rem", color: "#b91c1c" }}>{tr("ব্যালেন্সে যোগ হয়নি", "Excluded from balance")}</div>
                </div>
              </div>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>{tr("তারিখ ও সময়", "Date & Time")}</th>
                      <th>{tr("বিক্রয় মূল্য", "Sale Amount")}</th>
                      <th>{tr("রেট", "Rate")}</th>
                      <th>{tr("কমিশন", "Commission")}</th>
                      <th>{tr("নিট আয়", "Net Earning")}</th>
                      <th>{tr("স্ট্যাটাস", "Status")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredEarnings.slice(0, earnLimit).map((e) => (
                      <tr key={e.id}>
                        <td className="numeric" style={{ fontSize: "0.78rem", color: "var(--color-text-muted)", whiteSpace: "nowrap" }}>
                          {fmtDateTime(e.created_at, isBn)}
                        </td>
                        <td className="numeric">{fmtMoney(e.sale_amount)}</td>
                        <td className="numeric">{fmtDigits(e.rate_snapshot)}%</td>
                        <td className="numeric">{fmtMoney(e.commission_amount)}</td>
                        <td className="numeric"><strong>{fmtMoney(e.seller_earning)}</strong></td>
                        <td><span className={`status-pill ${e.status.toLowerCase()}`}>{e.status}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <SeeMoreBar
                total={filteredEarnings.length}
                visible={earnLimit}
                onMore={() => showMore("earnings")}
                onReset={() => resetLimit("earnings")}
                tr={tr}
                fmtDigits={fmtDigits}
              />
            </div>
          );
        })()}

        {/* ===================== TAB: DIRECT CHAT ===================== */}
        {tab === "chat" && (
          <div className="panel-card">
            <h3 style={{ marginBottom: 12 }}>{tr("ক্রেতাদের সাথে সরাসরি চ্যাট", "Customer Messages")}</h3>
            <ChatInboxPanel role="seller" onNotify={onNotify} />
          </div>
        )}

        {/* ===================== TAB: WALLET & PAYOUTS ===================== */}
        {tab === "wallet" && (
          <div className="form-grid" style={{ alignItems: "start" }}>
            <form className="panel-card" onSubmit={handleCreatePayout}>
              <h3>{tr("টাকা উত্তোলনের অনুরোধ", "Request Payout")}</h3>
              <div style={{ fontSize: "0.82rem", color: "var(--color-text-muted)", marginBottom: 10 }}>
                {tr("উত্তোলনযোগ্য ব্যালেন্স:", "Available Balance:")}{" "}
                <strong className="numeric" style={{ color: "var(--color-primary)" }}>
                  {fmtMoney(wallet?.available_balance || 0)}
                </strong>
              </div>

              <div className="form-grid" style={{ gap: 10 }}>
                <div className="form-field" style={{ marginBottom: 8 }}>
                  <label>{tr("পরিমাণ (৳) *", "Amount (৳) *")}</label>
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    required
                    value={payoutAmount}
                    onChange={(e) => setPayoutAmount(e.target.value)}
                    placeholder="500"
                  />
                </div>
                <div className="form-field" style={{ marginBottom: 8 }}>
                  <label>{tr("পেমেন্ট মেথড *", "Payment Method *")}</label>
                  <select
                    value={payoutMethod}
                    onChange={(e) => {
                      setPayoutMethod(e.target.value);
                      setPayoutDocFile(null);
                    }}
                  >
                    <option value="BKASH">bKash</option>
                    <option value="NAGAD">Nagad</option>
                    <option value="BANK">Bank Transfer</option>
                  </select>
                </div>
              </div>

              <PayoutMethodFields
                method={payoutMethod}
                details={payoutDetails}
                onChange={setPayoutDetails}
                tr={tr}
              />

              {/* সংরক্ষিত পেমেন্ট তথ্য (সর্বোচ্চ ২টি) */}
              {savedMethods.length > 0 && (
                <div style={{ marginBottom: 12, padding: 10, borderRadius: 10, background: "var(--color-bg)", border: "1px solid var(--color-border)" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
                    <strong style={{ fontSize: "0.8rem", color: "var(--color-text-muted)" }}>
                      {tr(
                        `সংরক্ষিত পেমেন্ট তথ্য (${fmtDigits(savedMethods.length)}/${fmtDigits(2)})`,
                        `Saved Payment Methods (${savedMethods.length}/2)`
                      )}
                    </strong>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    {savedMethods.map((pm) => (
                      <div
                        key={pm.id}
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: 8,
                          padding: "8px 10px",
                          borderRadius: 8,
                          background: "#fff",
                          border: "1px solid var(--color-border)",
                        }}
                      >
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div style={{ fontSize: "0.82rem", fontWeight: 700 }}>{pm.label || pm.payment_method}</div>
                          <div className="numeric" style={{ fontSize: "0.74rem", color: "var(--color-text-muted)" }}>
                            {pm.payment_method} · {pm.account_reference || "—"}
                          </div>
                        </div>
                        <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
                          <button
                            type="button"
                            className="btn-outline"
                            style={{ height: 28, fontSize: "0.74rem", padding: "0 10px" }}
                            onClick={() => handleApplySavedMethod(pm)}
                          >
                            {tr("ব্যবহার", "Use")}
                          </button>
                          <button
                            type="button"
                            className="btn-danger"
                            style={{ height: 28, padding: "0 8px" }}
                            title={tr("মুছে ফেলুন", "Delete")}
                            onClick={() => handleDeleteSavedMethod(pm.id)}
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* নতুন পেমেন্ট তথ্য সংরক্ষণের অপশন (সর্বোচ্চ ২টি হলে বন্ধ) */}
              {savedMethods.length < 2 ? (
                <div style={{ marginBottom: 12, padding: 10, borderRadius: 10, background: "#f0fdfa", border: "1px solid #99f6e4" }}>
                  <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.82rem", cursor: "pointer", fontWeight: 600 }}>
                    <input
                      type="checkbox"
                      checked={saveForFuture}
                      onChange={(e) => setSaveForFuture(e.target.checked)}
                    />
                    <span>
                      {tr(
                        `ভবিষ্যতের জন্য এই তথ্য সেভ রাখুন (${fmtDigits(savedMethods.length)}/${fmtDigits(2)})`,
                        `Save this payment method for later (${savedMethods.length}/2)`
                      )}
                    </span>
                  </label>
                  {saveForFuture && (
                    <input
                      value={saveMethodLabel}
                      onChange={(e) => setSaveMethodLabel(e.target.value)}
                      placeholder={tr("নাম দিন (যেমন: আমার পার্সোনাল বিকাশ)", "Label (e.g. My Personal bKash)")}
                      style={{
                        width: "100%",
                        height: 34,
                        marginTop: 8,
                        borderRadius: 8,
                        border: "1px solid var(--color-border)",
                        padding: "0 10px",
                        fontSize: "0.82rem",
                        background: "#fff",
                      }}
                    />
                  )}
                </div>
              ) : (
                <div style={{ fontSize: "0.75rem", color: "var(--color-text-subtle)", marginBottom: 10 }}>
                  {tr(
                    "সর্বোচ্চ ২টি পেমেন্ট তথ্য সেভ করা আছে। নতুন সেভ করতে উপরের একটি মুছে দিন।",
                    "Maximum 2 payment methods saved. Remove one above to save another."
                  )}
                </div>
              )}

              <button type="submit" className="btn-cta" disabled={submittingPayout || otpSending} style={{ width: "100%", display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6 }}>
                <ShieldCheck size={16} />
                <span>
                  {submittingPayout || otpSending
                    ? tr("ইমেইলে OTP পাঠানো হচ্ছে...", "Sending OTP to Email...")
                    : tr("OTP নিয়ে পেআউট অনুরোধ পাঠান", "Send OTP & Request Payout")}
                </span>
              </button>
            </form>

            <div className="panel-card">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
                <h3 style={{ margin: 0 }}>{tr("ওয়ালেট লেজার ও পেআউট ইতিহাস", "Wallet Ledger & Payout History")}</h3>
                <SearchInput
                  value={walletSearch}
                  onChange={setWalletSearch}
                  placeholder={tr("পেআউট #, মেথড, নম্বর বা ধরণ...", "Search payout #, method, account, type...")}
                />
                <TimeSortSelect
                  value={getSort("wallet")}
                  onChange={(v) => setSort("wallet", v)}
                  isBn={isBn}
                />
              </div>

              {/* সহজ ফিল্টার বাটন: সব / উত্তোলন / আয় (Add Money) */}
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 14 }}>
                <button
                  type="button"
                  className={`panel-tab ${walletFilter === "ALL" ? "active" : ""}`}
                  style={{ height: 34, fontSize: "0.82rem" }}
                  onClick={() => setWalletFilter("ALL")}
                >
                  {tr("সব লেনদেন", "All")}
                </button>
                <button
                  type="button"
                  className={`panel-tab ${walletFilter === "WITHDRAW" ? "active" : ""}`}
                  style={{ height: 34, fontSize: "0.82rem" }}
                  onClick={() => setWalletFilter("WITHDRAW")}
                >
                  <ArrowUpRight size={14} />
                  <span>{tr(`উত্তোলন (${fmtDigits(payouts.length)})`, `Withdraw (${payouts.length})`)}</span>
                </button>
                <button
                  type="button"
                  className={`panel-tab ${walletFilter === "ADD" ? "active" : ""}`}
                  style={{ height: 34, fontSize: "0.82rem" }}
                  onClick={() => setWalletFilter("ADD")}
                >
                  <ArrowDownLeft size={14} />
                  <span>{tr(`আয় / যোগ (${fmtDigits(addMoneyTxs.length)})`, `Add Money (${addMoneyTxs.length})`)}</span>
                </button>
              </div>

              {(() => {
                const filteredPayouts = sortByTime(
                  payouts.filter((p) =>
                    matchSearch(walletSearch, [
                      p.payout_number,
                      p.payment_method,
                      p.account_reference,
                      p.status,
                      p.amount,
                      p.transfer_reference,
                    ])
                  ),
                  getSort("wallet")
                );
                const filteredTxs = sortByTime(
                  visibleTxs.filter((tx) =>
                    matchSearch(walletSearch, [tx.transaction_type, tx.status, tx.amount])
                  ),
                  getSort("wallet")
                );
                const poLimit = getLimit("wallet_payouts");
                const txLimit = getLimit("wallet_txs");

                return (
                  <>
                    {/* Withdraw / Payout requests list */}
                    {(walletFilter === "ALL" || walletFilter === "WITHDRAW") && (
                      <div style={{ marginBottom: 14 }}>
                        {filteredPayouts.length === 0 ? (
                          walletFilter === "WITHDRAW" && (
                            <p style={{ color: "var(--color-text-muted)", fontSize: "0.88rem" }}>
                              {tr("এখনো কোনো উত্তোলনের অনুরোধ নেই।", "No withdrawal requests found.")}
                            </p>
                          )
                        ) : (
                          <>
                            <div className="list-stack">
                              {filteredPayouts.slice(0, poLimit).map((p) => (
                                <div key={p.id} className="list-row-card" style={{ background: "#fff", alignItems: "flex-start", gap: 10 }}>
                                  <div style={{ flex: 1, minWidth: 160 }}>
                                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                                      <strong className="numeric">{p.payout_number}</strong>
                                      <span className={`status-pill ${p.status.toLowerCase()}`}>{p.status}</span>
                                    </div>
                                    <div style={{ fontSize: "0.84rem", color: "var(--color-text-muted)", marginTop: 3 }}>
                                      <strong className="numeric" style={{ color: "var(--color-text)" }}>{fmtMoney(p.amount)}</strong> · {p.payment_method}
                                      {p.account_reference ? ` (${p.account_reference})` : ""}
                                    </div>
                                    <div style={{ fontSize: "0.74rem", color: "var(--color-text-subtle)", marginTop: 2 }}>
                                      {new Date(p.created_at).toLocaleString(isBn ? "bn-BD" : "en-US")}
                                    </div>
                                  </div>
                                  <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                                    <button
                                      type="button"
                                      className="btn-outline"
                                      style={{ height: 32, fontSize: "0.78rem" }}
                                      onClick={() => setViewingPayout(p)}
                                    >
                                      <Eye size={13} /> {tr("বিস্তারিত", "Details")}
                                    </button>
                                    {p.status === "PENDING" && (
                                      <button
                                        type="button"
                                        className="btn-primary"
                                        style={{ height: 32, fontSize: "0.78rem" }}
                                        onClick={() => openEditPayoutModal(p)}
                                      >
                                        <Pencil size={13} /> {tr("এডিট", "Edit")}
                                      </button>
                                    )}
                                  </div>
                                </div>
                              ))}
                            </div>
                            <SeeMoreBar
                              total={filteredPayouts.length}
                              visible={poLimit}
                              onMore={() => showMore("wallet_payouts")}
                              onReset={() => resetLimit("wallet_payouts")}
                              tr={tr}
                              fmtDigits={fmtDigits}
                            />
                          </>
                        )}
                      </div>
                    )}

                    {/* Ledger items */}
                    {walletFilter !== "WITHDRAW" && (
                      <div>
                        {filteredTxs.length === 0 ? (
                          <p style={{ color: "var(--color-text-muted)", fontSize: "0.88rem" }}>
                            {tr("কোনো লেনদেন পাওয়া যায়নি।", "No transactions found.")}
                          </p>
                        ) : (
                          <>
                            {filteredTxs.slice(0, txLimit).map((tx) => {
                              const num = Number(tx.amount || 0);
                              const isCredit =
                                tx.transaction_type === "EARNING_RELEASED" ||
                                tx.transaction_type === "PAYOUT_REJECTED_REFUND";
                              const isDebit =
                                num < 0 ||
                                tx.transaction_type === "EARNING_REVERSED" ||
                                tx.transaction_type === "PAYOUT_REQUEST";
                              const color = isCredit
                                ? "#065f46"
                                : isDebit
                                  ? "#b91c1c"
                                  : "var(--color-text-muted)";
                              const sign = isCredit && num > 0 ? "+" : "";
                              return (
                                <div key={tx.id} className="list-row-card" style={{ marginBottom: 8, background: "#f8fafc" }}>
                                  <div>
                                    <div style={{ fontSize: "0.84rem", fontWeight: 600 }}>{tx.transaction_type}</div>
                                    <div style={{ fontSize: "0.74rem", color: "var(--color-text-subtle)" }}>
                                      {tx.status} · {new Date(tx.created_at).toLocaleString(isBn ? "bn-BD" : "en-US")}
                                    </div>
                                  </div>
                                  <strong className="numeric" style={{ color }}>
                                    {sign}
                                    {num < 0 ? `-${fmtMoney(Math.abs(num))}` : fmtMoney(num)}
                                  </strong>
                                </div>
                              );
                            })}
                            <SeeMoreBar
                              total={filteredTxs.length}
                              visible={txLimit}
                              onMore={() => showMore("wallet_txs")}
                              onReset={() => resetLimit("wallet_txs")}
                              tr={tr}
                              fmtDigits={fmtDigits}
                            />
                          </>
                        )}
                      </div>
                    )}
                  </>
                );
              })()}
            </div>
          </div>
        )}
      </div>

      {/* ===================== MODAL: VIEW PAYOUT DETAILS ===================== */}
      {viewingPayout && (
        <div
          style={{ position: "fixed", inset: 0, background: "rgba(15, 23, 42, 0.5)", zIndex: 1000, display: "grid", placeItems: "center", padding: 16 }}
          onClick={() => setViewingPayout(null)}
        >
          <div
            className="panel-card"
            style={{ width: "100%", maxWidth: 560, maxHeight: "90vh", overflowY: "auto", margin: 0 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <div>
                <h3 style={{ margin: 0 }}>{tr("পেআউট অনুরোধের বিবরণ", "Payout Request Details")}</h3>
                <div style={{ fontSize: "0.82rem", color: "var(--color-text-muted)", marginTop: 2 }}>
                  <strong className="numeric">{viewingPayout.payout_number}</strong> ·{" "}
                  <span className={`status-pill ${viewingPayout.status.toLowerCase()}`}>{viewingPayout.status}</span>
                </div>
              </div>
              <button type="button" className="btn-outline" style={{ height: 34, padding: "0 10px" }} onClick={() => setViewingPayout(null)}>
                <X size={16} />
              </button>
            </div>

            <div className="detail-grid" style={{ gridTemplateColumns: "1fr 1fr", marginBottom: 12 }}>
              <div className="detail-box">
                <div className="detail-label">{tr("উত্তোলনের পরিমাণ", "Amount")}</div>
                <div className="detail-value numeric" style={{ color: "var(--color-primary)" }}>{fmtMoney(viewingPayout.amount)}</div>
              </div>
              <div className="detail-box">
                <div className="detail-label">{tr("পেমেন্ট মেথড", "Method")}</div>
                <div className="detail-value">{viewingPayout.payment_method}</div>
              </div>
            </div>

            <PayoutDetailsGrid payout={viewingPayout} tr={tr} onCopy={handleCopy} />

            <div style={{ fontSize: "0.76rem", color: "var(--color-text-subtle)", marginTop: 12 }}>
              {tr("জমা দেওয়ার সময়:", "Submitted:")} {new Date(viewingPayout.created_at).toLocaleString(isBn ? "bn-BD" : "en-US")}
              {viewingPayout.processed_at && (
                <>
                  {" · "}
                  {tr("সম্পন্ন:", "Processed:")} {new Date(viewingPayout.processed_at).toLocaleString(isBn ? "bn-BD" : "en-US")}
                </>
              )}
            </div>

            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 14 }}>
              {viewingPayout.status === "PENDING" && (
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => {
                    const po = viewingPayout;
                    setViewingPayout(null);
                    openEditPayoutModal(po);
                  }}
                >
                  <Pencil size={14} /> {tr("তথ্য আপডেট করুন", "Edit Request")}
                </button>
              )}
              <button type="button" className="btn-outline" onClick={() => setViewingPayout(null)}>
                {tr("বন্ধ করুন", "Close")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================== MODAL: EDIT PENDING PAYOUT ===================== */}
      {editingPayout && (
        <div
          style={{ position: "fixed", inset: 0, background: "rgba(15, 23, 42, 0.5)", zIndex: 1000, display: "grid", placeItems: "center", padding: 16 }}
          onClick={() => setEditingPayout(null)}
        >
          <form
            className="panel-card"
            style={{ width: "100%", maxWidth: 560, maxHeight: "90vh", overflowY: "auto", margin: 0 }}
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSaveEditPayout}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <div>
                <h3 style={{ margin: 0 }}>{tr("পেন্ডিং পেআউট আপডেট করুন", "Update Pending Payout")}</h3>
                <div className="numeric" style={{ fontSize: "0.82rem", color: "var(--color-text-muted)" }}>
                  {editingPayout.payout_number} · {tr("ম্যানেজার অনুমোদনের আগে পর্যন্ত পরিবর্তনযোগ্য", "Editable until manager approves")}
                </div>
              </div>
              <button type="button" className="btn-outline" style={{ height: 34, padding: "0 10px" }} onClick={() => setEditingPayout(null)}>
                <X size={16} />
              </button>
            </div>

            <div className="form-grid" style={{ gap: 10 }}>
              <div className="form-field" style={{ marginBottom: 8 }}>
                <label>{tr("পরিমাণ (৳) *", "Amount (৳) *")}</label>
                <input
                  type="number"
                  min="1"
                  step="0.01"
                  required
                  value={editPayoutAmount}
                  onChange={(e) => setEditPayoutAmount(e.target.value)}
                />
              </div>
              <div className="form-field" style={{ marginBottom: 8 }}>
                <label>{tr("পেমেন্ট মেথড *", "Payment Method *")}</label>
                <select value={editPayoutMethod} onChange={(e) => setEditPayoutMethod(e.target.value)}>
                  <option value="BKASH">bKash</option>
                  <option value="NAGAD">Nagad</option>
                  <option value="BANK">Bank Transfer</option>
                </select>
              </div>
            </div>

            <PayoutMethodFields
              method={editPayoutMethod}
              details={editPayoutDetails}
              onChange={setEditPayoutDetails}
              tr={tr}
            />

            <div style={{ display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 12 }}>
              <button type="button" className="btn-outline" onClick={() => setEditingPayout(null)}>
                {tr("বাতিল", "Cancel")}
              </button>
              <button type="submit" className="btn-cta" disabled={savingEditPayout}>
                {savingEditPayout ? tr("আপডেট হচ্ছে...", "Saving...") : tr("আপডেট সংরক্ষণ করুন", "Save Changes")}
              </button>
            </div>
          </form>
        </div>
      )}
      {/* ===================== MODAL: PAYOUT EMAIL OTP VERIFICATION ===================== */}
      {otpModalOpen && (
        <div
          style={{ position: "fixed", inset: 0, background: "rgba(15, 23, 42, 0.55)", zIndex: 1100, display: "grid", placeItems: "center", padding: 16 }}
          onClick={() => setOtpModalOpen(false)}
        >
          <form
            className="panel-card"
            style={{ width: "100%", maxWidth: 440, margin: 0 }}
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleConfirmPayoutWithOtp}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
              <h3 style={{ margin: 0, display: "flex", alignItems: "center", gap: 6 }}>
                <ShieldCheck size={19} color="var(--color-primary)" />
                <span>{tr("ইমেইল OTP যাচাই", "Verify Withdrawal OTP")}</span>
              </h3>
              <button type="button" className="btn-outline" style={{ height: 32, padding: "0 10px" }} onClick={() => setOtpModalOpen(false)}>
                <X size={15} />
              </button>
            </div>

            <div style={{ fontSize: "0.86rem", color: "var(--color-text-muted)", marginBottom: 12, lineHeight: 1.5 }}>
              {tr(
                `নিরাপত্তার জন্য আপনার নিবন্ধিত ইমেইলে (${otpMaskedEmail || seller?.email || ""}) ৬ ডিজিটের একটি OTP কোড পাঠানো হয়েছে। কোডটি দিলে আপনার উত্তোলনের অনুরোধ জমা হবে।`,
                `For security, a 6-digit OTP has been sent to your registered email (${otpMaskedEmail || seller?.email || ""}). Enter it below to submit your withdrawal.`
              )}
            </div>

            <div className="detail-box" style={{ marginBottom: 12, background: "#f0fdfa", borderColor: "#99f6e4" }}>
              <div className="detail-label">{tr("উত্তোলনের সারসংক্ষেপ", "Withdrawal Summary")}</div>
              <div className="numeric" style={{ fontWeight: 700, fontSize: "0.95rem", color: "var(--color-primary-dark)" }}>
                {fmtMoney(payoutAmount || 0)} · {payoutMethod} {getDraftAccountRef() ? `(${getDraftAccountRef()})` : ""}
              </div>
            </div>

            <div className="form-field">
              <label>{tr("৬ ডিজিটের OTP কোড *", "6-Digit OTP Code *")}</label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                required
                autoFocus
                value={otpCode}
                onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                placeholder="123456"
                className="numeric"
                style={{ fontSize: "1.25rem", letterSpacing: "0.28em", textAlign: "center", fontWeight: 700 }}
              />
            </div>

            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, marginTop: 12, flexWrap: "wrap" }}>
              <button
                type="button"
                className="btn-outline"
                disabled={otpCooldown > 0 || otpSending}
                style={{ height: 38, fontSize: "0.8rem" }}
                onClick={requestWithdrawOtp}
              >
                {otpCooldown > 0
                  ? tr(`পুনরায় পাঠান (${fmtDigits(otpCooldown)}s)`, `Resend (${otpCooldown}s)`)
                  : otpSending
                    ? tr("পাঠানো হচ্ছে...", "Sending...")
                    : tr("OTP আবার পাঠান", "Resend OTP")}
              </button>
              <button
                type="submit"
                className="btn-cta"
                disabled={otpVerifying}
                style={{ height: 38, padding: "0 18px" }}
              >
                {otpVerifying
                  ? tr("যাচাই হচ্ছে...", "Verifying...")
                  : tr("যাচাই করে জমা দিন", "Verify & Submit")}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* দ্রুত দাম / ডিসকাউন্ট / ফ্রি আপডেট মোডাল */}
      {pricingProduct && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.55)",
            zIndex: 1300,
            display: "grid",
            placeItems: "center",
            padding: 16,
          }}
          onClick={() => setPricingProduct(null)}
        >
          <form
            className="panel-card"
            style={{ width: "100%", maxWidth: 460, margin: 0 }}
            onClick={(e) => e.stopPropagation()}
            onSubmit={async (e) => {
              e.preventDefault();
              setSavingPricing(true);
              try {
                await productsApi.update(pricingProduct.id, {
                  is_free: Boolean(pricingForm.is_free),
                  price: pricingForm.is_free ? "0.00" : String(pricingForm.price || "0.00"),
                  original_price: pricingForm.original_price ? String(pricingForm.original_price) : null,
                });
                setPricingProduct(null);
                await loadData();
                onNotify(
                  pricingForm.is_free
                    ? tr("পণ্যটি এখন ফ্রি (শুধু ডেলিভারি চার্জ) হিসেবে সেট হয়েছে!", "Product is now set to FREE (delivery fee only)!")
                    : tr("পণ্যের মূল্য ও ছাড় আপডেট হয়েছে!", "Product price & discount updated!"),
                  "success"
                );
              } catch (err) {
                onNotify(err.message, "info");
              } finally {
                setSavingPricing(false);
              }
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
              <h3 style={{ margin: 0, fontSize: "1.02rem" }}>{tr("দাম, ছাড় ও ফ্রি সেটিংস", "Price, Discount & Free Settings")}</h3>
              <button type="button" className="btn-outline" style={{ height: 32, padding: "0 8px" }} onClick={() => setPricingProduct(null)}>
                <X size={15} />
              </button>
            </div>
            <div style={{ fontSize: "0.86rem", color: "var(--color-text-muted)", marginBottom: 12 }}>
              <strong>{pricingProduct.title}</strong>
            </div>
            <label
              style={{
                display: "flex",
                alignItems: "center",
                gap: 8,
                padding: "10px 12px",
                borderRadius: 10,
                background: pricingForm.is_free ? "#ecfdf5" : "#f8fafc",
                border: `1px solid ${pricingForm.is_free ? "#6ee7b7" : "var(--color-border)"}`,
                cursor: "pointer",
                fontWeight: 700,
                fontSize: "0.86rem",
                marginBottom: 12,
              }}
            >
              <input
                type="checkbox"
                checked={pricingForm.is_free}
                onChange={(e) =>
                  setPricingForm((prev) => ({
                    ...prev,
                    is_free: e.target.checked,
                    original_price:
                      e.target.checked && !prev.original_price && prev.price
                        ? prev.price
                        : prev.original_price,
                  }))
                }
              />
              <span>{tr("বিনামূল্যে (FREE) দিন — শুধু ডেলিভারি চার্জ", "Give away FREE — delivery fee only")}</span>
            </label>
            <div className="form-field">
              <label>{tr("বিক্রয় মূল্য (৳)", "Selling Price (৳)")}</label>
              <input
                type="number"
                min="0"
                step="0.01"
                required={!pricingForm.is_free}
                disabled={pricingForm.is_free}
                value={pricingForm.is_free ? "0" : pricingForm.price}
                onChange={(e) => setPricingForm({ ...pricingForm, price: e.target.value })}
              />
            </div>
            <div className="form-field">
              <label>{tr("পূর্বের মূল্য / Original Price (ঐচ্ছিক, ৳)", "Original Price (Optional, ৳)")}</label>
              <input
                type="number"
                min="0"
                step="0.01"
                placeholder="e.g. 500"
                value={pricingForm.original_price}
                onChange={(e) => setPricingForm({ ...pricingForm, original_price: e.target.value })}
              />
            </div>
            <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
              <button type="button" className="btn-outline" onClick={() => setPricingProduct(null)}>
                {tr("বাতিল", "Cancel")}
              </button>
              <button type="submit" className="btn-primary" disabled={savingPricing}>
                {savingPricing ? tr("সংরক্ষণ হচ্ছে...", "Saving...") : tr("সেভ করুন", "Save Changes")}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ইনলাইন KYC মোডাল — পণ্যের ফর্ম না হারিয়েই সরাসরি KYC সম্পন্ন করুন */}
      {showKycModal && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(15, 23, 42, 0.58)",
            zIndex: 1300,
            display: "grid",
            placeItems: "center",
            padding: 16,
          }}
          onClick={() => setShowKycModal(false)}
        >
          <div
            style={{
              width: "100%",
              maxWidth: 780,
              maxHeight: "90vh",
              overflowY: "auto",
              borderRadius: 16,
              background: "#f8fafc",
              padding: 12,
              boxShadow: "0 24px 60px rgba(15, 23, 42, 0.25)",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 8 }}>
              <button
                type="button"
                className="btn-outline"
                style={{ height: 34, padding: "0 12px" }}
                onClick={() => setShowKycModal(false)}
              >
                <X size={16} /> <span>{tr("বন্ধ করুন", "Close")}</span>
              </button>
            </div>
            <SellerKycPanel
              seller={seller}
              docs={docs}
              onReload={async () => {
                await loadData();
              }}
              onNotify={onNotify}
            />
          </div>
        </div>
      )}
    </section>
  );
}
