// প্রোডাক্ট নরম্যালাইজার — ব্যাকএন্ডের যেকোনো ক্যাটাগরি/ডিটেইলস UI কার্ড ফরম্যাটে আনে

import { conditionToBangla, extractExpiryYear } from "../utils/format";
import { productsApi } from "./endpoints";
import { unwrapList } from "./apiClient";

export const CATEGORY_TO_SLUG = {
  ALL: "",
  BOOKS: "books",
  CLOTHES: "clothes",
  MEDICINE: "medicine",
  SECONDHAND: "second-hand-essentials",
};

export function normalizeProduct(item) {
  const catName = String(item.category_name || "").toLowerCase();
  let categoryKey = "SECONDHAND";
  if (catName.includes("medicine") || catName.includes("ওষুধ") || item.medicine_details) {
    categoryKey = "MEDICINE";
  } else if (catName.includes("book") || catName.includes("বই") || item.book_details) {
    categoryKey = "BOOKS";
  } else if (catName.includes("cloth") || catName.includes("কাপড়") || item.clothing_details) {
    categoryKey = "CLOTHES";
  } else if (item.condition && item.condition !== "NEW") {
    categoryKey = "SECONDHAND";
  }

  let statusChip = `কন্ডিশন: ${conditionToBangla(item.condition)}`;
  if (item.medicine_details?.expiry_date) {
    const year = extractExpiryYear(item.medicine_details.expiry_date);
    statusChip = year ? `মেয়াদ: ${year}` : "যাচাইকৃত ওষুধ";
  }

  const priceNum = Number(item.price || 0);
  const origNum = item.original_price != null ? Number(item.original_price) : null;
  const isFree = Boolean(item.is_free) || priceNum === 0;
  const discountPct = Number(
    item.discount_percent ??
      (origNum && origNum > priceNum && priceNum > 0
        ? Math.round(((origNum - priceNum) / origNum) * 100)
        : isFree
          ? 100
          : 0)
  );
  const originalPrice = origNum && origNum > priceNum ? origNum : null;
  const discountText = isFree ? "FREE" : discountPct > 0 ? `-${discountPct}%` : null;

  return {
    id: item.id,
    isLive: true,
    categoryKey,
    categoryName: item.category_name,
    subcategoryName: item.subcategory_name,
    sellerId: item.seller_id,
    title: item.title,
    sellerName: item.shop_name || "শেয়ারবন্ধন বিক্রেতা",
    price: priceNum,
    isFree,
    originalPrice,
    discountPercent: discountPct,
    discountText,
    stock: Number(item.available_quantity ?? 0),
    condition: item.condition,
    statusChip,
    description: item.description || "",
    images: item.images || [],
    medicineDetails: item.medicine_details
      ? {
          genericName: item.medicine_details.generic_name,
          manufacturer: item.medicine_details.manufacturer,
          batchNumber: item.medicine_details.batch_number,
          expiryDate: item.medicine_details.expiry_date,
          strength: item.medicine_details.strength,
          dosageForm: item.medicine_details.dosage_form,
          unitsPerStrip: item.medicine_details.units_per_strip,
          unitPrice: item.medicine_details.unit_price != null ? Number(item.medicine_details.unit_price) : null,
          stripPrice: item.medicine_details.strip_price != null ? Number(item.medicine_details.strip_price) : null,
          prescriptionRequired: item.medicine_details.prescription_required,
        }
      : null,
    bookDetails: item.book_details
      ? {
          author: item.book_details.author,
          publisher: item.book_details.publisher,
          isbn: item.book_details.isbn,
          edition: item.book_details.edition,
          language: item.book_details.language,
          pages: item.book_details.pages,
        }
      : null,
    clothingDetails: item.clothing_details
      ? {
          size: item.clothing_details.size,
          color: item.clothing_details.color,
          material: item.clothing_details.material,
          gender: item.clothing_details.gender,
          fitType: item.clothing_details.fit_type,
        }
      : null,
  };
}

export async function fetchPublishedProductsPage({
  page = 1,
  pageSize = 8,
  categoryKey = "ALL",
  search = "",
  sortBy = "FEATURED",
} = {}) {
  const params = {
    page,
    page_size: pageSize,
  };
  const slug = CATEGORY_TO_SLUG[categoryKey];
  if (slug) params.category = slug;
  if (search && search.trim()) params.search = search.trim();
  if (sortBy === "PRICE_ASC") params.ordering = "price";
  else if (sortBy === "PRICE_DESC") params.ordering = "-price";
  else params.ordering = "-created_at";

  const data = await productsApi.list(params);
  const items = unwrapList(data).map(normalizeProduct);
  return {
    items,
    count: typeof data?.count === "number" ? data.count : items.length,
    hasNext: Boolean(data?.next),
  };
}

export async function fetchPublishedProducts(params = { page_size: 8 }) {
  const data = await productsApi.list(params);
  return unwrapList(data).map(normalizeProduct);
}
