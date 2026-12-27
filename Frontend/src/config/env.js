// env ফাইল থেকে কনফিগারেশন — ডোমেইন বদলালে শুধু Frontend/.env পরিবর্তন করলেই হবে
export const ENV = {
  APP_NAME: import.meta.env.VITE_APP_NAME || "শেয়ারবন্ধন মার্ট",
  API_ORIGIN: (import.meta.env.VITE_API_ORIGIN || "http://127.0.0.1:8000").replace(/\/$/, ""),
  API_BASE_URL: (
    import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000/api/v1"
  ).replace(/\/$/, ""),
  MEDIA_BASE_URL: (
    import.meta.env.VITE_MEDIA_BASE_URL || "http://127.0.0.1:8000/media"
  ).replace(/\/$/, ""),
  CURRENCY_SYMBOL: import.meta.env.VITE_CURRENCY_SYMBOL || "৳",
  DEFAULT_SHIPPING_FEE: Number(import.meta.env.VITE_DEFAULT_SHIPPING_FEE ?? 60),
  ENABLE_DEMO_FALLBACK:
    String(import.meta.env.VITE_ENABLE_DEMO_FALLBACK || "false").toLowerCase() === "true",
  GOOGLE_CLIENT_ID: import.meta.env.VITE_GOOGLE_CLIENT_ID || "",
};
