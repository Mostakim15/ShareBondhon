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

// DRF validation dict বা detail error কে পরিষ্কার বাংলা/ইংরেজি মেসেজে রূপান্তর
export function parseApiError(payload, statusCode) {
  if (!payload) return `অনুরোধ ব্যর্থ হয়েছে (HTTP ${statusCode})।`;
  if (typeof payload === "string") return payload;
  if (payload.detail) return String(payload.detail);
  if (payload.message) return String(payload.message);
  if (Array.isArray(payload)) return payload.map(String).join(" ");

  const parts = [];
  for (const [field, value] of Object.entries(payload)) {
    if (Array.isArray(value)) {
      parts.push(`${field}: ${value.join(", ")}`);
    } else if (value && typeof value === "object") {
      parts.push(`${field}: ${parseApiError(value, statusCode)}`);
    } else if (value != null) {
      parts.push(`${field}: ${String(value)}`);
    }
  }
  return parts.join(" | ") || `অনুরোধ ব্যর্থ হয়েছে (HTTP ${statusCode})।`;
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

  const headers = { Accept: "application/json" };
  if (body !== undefined) {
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
    body: body !== undefined ? JSON.stringify(body) : undefined,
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
    throw err;
  }

  return payload;
}

export function unwrapList(data) {
  if (!data) return [];
  return Array.isArray(data) ? data : data.results || [];
}
