# শেয়ারবন্ধন মার্ট — React Frontend

React + Vite দিয়ে নির্মিত **ShareBondhon Mart** এর মোবাইল-রেসপনসিভ ফ্রন্টএন্ড।

## ফন্ট সেটআপ (আলিনুর নক্ষত্র)

বড় হেডিং ও হিরো ব্যানারের স্লোগানে **Alinur Nakkhatra** ফন্ট ব্যবহার করার জন্য তোমার ফন্ট ফাইলটি নিচের পাথে রাখো:

```text
Frontend/public/fonts/AlinurNakkhatra.woff2
Frontend/public/fonts/AlinurNakkhatra.ttf
```

`@font-face` কনফিগারেশন ইতিমধ্যেই [src/styles/fonts.css](src/styles/fonts.css)-এ সেট করা আছে। ফাইল না রাখা পর্যন্ত fallback হিসেবে Google Font **Hind Siliguri** ও **Inter** কাজ করবে।

## কালার প্যালেট (60-30-10 রুল)

- **৬০% ব্যাকগ্রাউন্ড:** `#F8FAFC` (পেজ), `#FFFFFF` (কার্ড)
- **৩০% ব্র্যান্ড ও নেভিগেশন:** `#0F766E` (Deep Teal)
- **১০% CTA বাটন:** `#EA580C` (Warm Terracotta / Burnt Orange)
- **টেক্সট ও বর্ডার:** `#0F172A`, `#475569`, `#E2E8F0`
- **ক্যাটাগরি ব্যাজ:** ওষুধ (`#E0F2FE`/`#0369A1`), বই (`#FEF3C7`/`#B45309`), কাপড় (`#F3E8FF`/`#7E22CE`), সেকেন্ড-হ্যান্ড (`#DCFCE7`/`#15803D`)

## চালানোর নিয়ম

```powershell
cd Frontend
npm install
npm run dev
```

ব্রাউজারে open করো: `http://localhost:3000`

> Django ব্যাকএন্ড (`http://127.0.0.1:8000`) চালু থাকলে `/api/v1/products/` থেকে লাইভ পণ্য দেখাবে এবং **লগইন** বাটনে ক্লিক করে JWT authentication টেস্ট করা যাবে। ব্যাকএন্ড বন্ধ থাকলে স্বয়ংক্রিয়ভাবে সুন্দর বাংলা ডেমো ক্যাটালগ দেখাবে।
