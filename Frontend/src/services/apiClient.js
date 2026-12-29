// .env ভিত্তিক কেন্দ্রীয় API ক্লায়েন্ট — অটো JWT Bearer + Refresh Token Rotation সহ

import { ENV } from "../config/env";

const STORAGE_KEY = "sharebondhon_auth_v2";

export function getStoredAuth() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function saveStoredAuth(auth) {
  if (!auth) {
    localStorage.removeItem(STORAGE_KEY);
  } else {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(auth));
  }
}

// DRF validation dict বা detail error কে পরিষ্কার, user-friendly মেসেজে রূপান্তর
export function parseApiError(payload, statusCode) {
  if (!payload) return `অনুরোধ ব্যর্থ হয়েছে (HTTP ${statusCode})।`;
  if (typeof payload === "string") {
    const lower = payload.toLowerCase();
    // HTML debug page কখনোই ইউজারকে দেখানো হবে না
    if (lower.includes("<!doctype") || lower.includes("<html") || lower.includes("<body")) {
      return `সার্ভারে সমস্যা হয়েছে (HTTP ${statusCode})। অনুগ্রহ করে তথ্য যাচাই করে আবার চেষ্টা করুন।`;
    }
    return payload.slice(0, 220);
  }
  if (payload.detail) return String(payload.detail);
  if (payload.message) return String(payload.message);
  if (Array.isArray(payload)) return payload.map(String).join(" ");

  const friendlyLabels = {
    password: "পাসওয়ার্ড",
    password_confirm: "পাসওয়ার্ড নিশ্চিতকরণ",
    email: "ইমেইল",
    username: "ইউজারনেম",
    phone: "ফোন",
    shop_name: "দোকানের নাম",
    tc_accepted: "শর্তাবলী",
  };

  const parts = [];
  for (const [field, value] of Object.entries(payload)) {
    const label = friendlyLabels[field] || field;
    if (Array.isArray(value)) {
      const text = value.join(" ");
      if (text.toLowerCase().includes("too similar")) {
        parts.push("পাসওয়ার্ডটি আপনার নাম, ইমেইল বা ইউজারনেমের মতো হয়ে গেছে — একটু ভিন্ন পাসওয়ার্ড দিন।");
      } else if (text.toLowerCase().includes("too common")) {
        parts.push("পাসওয়ার্ডটি খুব সহজ — অক্ষর, সংখ্যা ও চিহ্ন মিশিয়ে দিন।");
      } else if (text.toLowerCase().includes("at least 8")) {
        parts.push("পাসওয়ার্ড কমপক্ষে ৮ অক্ষরের হতে হবে।");
      } else {
        parts.push(`${label}: ${text}`);
      }
    } else if (value && typeof value === "object") {
      parts.push(`${label}: ${parseApiError(value, statusCode)}`);
    } else if (value != null) {
      parts.push(`${label}: ${String(value)}`);
    }
  }
  return parts.join(" • ") || `অনুরোধ ব্যর্থ হয়েছে (HTTP ${statusCode})।`;
}

let refreshPromise = null;
let authExpiredListener = null;

export function setAuthExpiredListener(fn) {
  authExpiredListener = fn;
}

async function tryRefreshAccessToken() {
  const current = getStoredAuth();
  if (!current?.refresh) return null;

  if (!refreshPromise) {
    refreshPromise = fetch(`${ENV.API_BASE_URL}/accounts/token/refresh/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refresh: current.refresh }),
    })
      .then(async (res) => {
        if (!res.ok) return null;
        const data = await res.json();
        const updated = {
          ...current,
          access: data.access,
          refresh: data.refresh || current.refresh,
        };
        saveStoredAuth(updated);
        return updated.access;
      })
      .catch(() => null)
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

export async function apiRequest(path, options = {}) {
  const {
    method = "GET",
    body,
    auth = true,
    isRetry = false,
    baseUrl = ENV.API_BASE_URL,
  } = options;

  const isFormData = typeof FormData !== "undefined" && body instanceof FormData;
  const headers = { Accept: "application/json" };
  if (body !== undefined && !isFormData) {
    headers["Content-Type"] = "application/json";
  }

  const stored = getStoredAuth();
  if (auth && stored?.access) {
    headers.Authorization = `Bearer ${stored.access}`;
  }

  const url = path.startsWith("http") ? path : `${baseUrl}${path}`;
  const response = await fetch(url, {
    method,
    headers,
    body: body === undefined ? undefined : isFormData ? body : JSON.stringify(body),
  });

  // 401 হলে স্বয়ংক্রিয়ভাবে refresh token দিয়ে নতুন access token এনে retry করে
  if (response.status === 401 && auth && !isRetry && stored?.refresh) {
    const newAccess = await tryRefreshAccessToken();
    if (newAccess) {
      return apiRequest(path, { ...options, isRetry: true });
    }
    saveStoredAuth(null);
    if (authExpiredListener) authExpiredListener();
  }

  if (response.status === 204) return null;

  const text = await response.text();
  let payload = null;
  if (text) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = text;
    }
  }

  if (!response.ok) {
    const err = new Error(parseApiError(payload, response.status));
    err.status = response.status;
    err.payload = payload;
    err.retryAfter = Number(payload?.retry_after || 0);
    err.code = payload?.code || "";
    throw err;
  }

  return payload;
}

export function unwrapList(data) {
  if (!data) return [];
  return Array.isArray(data) ? data : data.results || [];
}
