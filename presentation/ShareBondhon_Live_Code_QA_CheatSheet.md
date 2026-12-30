# CSE 3292 · 12-Minute Presentation & Live Code Q&A Guide

**Project:** ShareBondhon (শেয়ারবন্ধন) — Team Songrag  
**Presenters:** Md Mostakim Hossen (`41240102096`) & Md Mahadi Hasan (`41240102065`)  
**Total Time:** 12 Minutes (**6 min Slides + 1 min Quick Demo + 5 min Live Code Q&A**)  
**Camera:** Must stay **ON** for BOTH members throughout!

---

## 1. Speaking Split (6 Minutes — Fast, Confident, Natural)

| Time | Slide(s) | Speaker | Key Points (Don't Read Slides!) |
|---|---|---|---|
| **0:00 – 0:45** | **1–2** | **Mostakim** | Introduce team & project title. Share Dhaka stats (`95.46%` nurses, `47%` dustbin disposal, `72%` want take-back). Explain why existing classified sites lack trust/safety. |
| **0:45 – 1:45** | **3–4** | **Mahadi** | Show ShareBondhon solution: Buy, Sell, Free Giveaway, Donate. Walk through 3 roles (Buyer, Seller, Manager) and highlight 10% sales commission vs. 0% donation fee. |
| **1:45 – 2:45** | **5** | **Mostakim** | Explain Modular Monolith architecture (`18` apps, `57` models, `170` routes, React 19 + Django 6.1 + PostgreSQL 18.7). Justify **why Modular Monolith instead of microservices** (atomic DB transactions!). |
| **2:45 – 3:45** | **6** | **Mahadi** | Walk through 3-layer medicine expiry check + 2-tier KYC gate + atomic multi-vendor checkout (`transaction.atomic()` + `select_for_update()`). |
| **3:45 – 4:30** | **7–8** | **Mostakim** | Show real UI screenshots quickly. Highlight 2–3 real bugs solved (SSLCommerz `127.0.0.1` redirect bug, Google unusable password hint, `2^n` backoff, REST chat without Redis). |
| **4:30 – 5:30** | **9–10** | **Mahadi** | Honest metrics (`13/15` pytest + explain the 2 legacy KYC-gate failures!), RedX `200 OK` vs. Pathao timeout, limitations (DGDA, S3/R2, SMTP), future work, thank panel! |

*(Keep 30–60 sec buffer to show 1 quick live click on Vercel if time allows — keep tabs pre-opened!)*

---

## 2. Files to Keep Open in VS Code for Live Code Q&A

Open these exact 6 tabs **before** joining the call:
1. `ShareBondhon/apps/orders/services.py` — `checkout_cart()`, `transaction.atomic()`, `select_for_update()`, 10% commission split
2. `ShareBondhon/apps/products/views.py` — `submit()` 2-tier KYC gate (`HTTP 400`, `kyc_required=True`)
3. `ShareBondhon/apps/products/serializers.py` — `MedicineDetailsSerializer` (expiry check + unit/strip price auto-calc) & `ProductImageSerializer` (magic-byte check + HTTPS `image_key` fallback)
4. `ShareBondhon/apps/accounts/backoff.py` — `2^n` exponential backoff (`record_failure`, `get_retry_after`)
5. `ShareBondhon/apps/payments/views.py` — proxy-aware `backend_url` SSLCommerz callback fix
6. `ShareBondhon/apps/notifications/chat_views.py` — Customer ↔ Seller direct chat threads/messages

---

## 3. Top 12 Likely Panel Questions & Short Confident Answers

1. **Why Django Modular Monolith instead of Microservices?**  
   > Multi-vendor checkout touches orders, inventory, commissions, wallets, and audit logs together. A modular monolith lets us wrap all of them in a **single ACID `transaction.atomic()`** while keeping 18 clean apps for future extraction.

2. **How do you prevent race conditions / overselling when 2 buyers buy the last item?**  
   > Inside `checkout_cart()` we use `transaction.atomic()` with **`select_for_update()`** row-level locking on `Inventory`, so the second transaction waits until the first commits or rolls back.

3. **Why UUID primary keys instead of auto-increment integers?**  
   > Prevents sequential ID enumeration/scraping (e.g., guessing `/orders/101`, `/orders/102`) and avoids key collisions across environments.

4. **How do you handle money precision?**  
   > Every price, commission, shipping rate, and wallet balance uses fixed-precision **`DecimalField`**, never floating-point `float`, avoiding binary rounding errors (`0.1 + 0.2 != 0.3`).

5. **How does your 3-layer medicine expiry validation work?**  
   > (1) DRF serializer rejects `expiry_date <= today` or `<= mfg_date`; (2) PostgreSQL `CheckConstraint` enforces `expiry_date > manufacturing_date`; (3) Manager re-verifies before setting `PUBLISHED`.

6. **Why did 2 of your 15 `pytest` tests fail?**  
   > Those 2 legacy tests create sellers *before* our 2-tier KYC gate (`sellers.0004`) was added, so `/submit/` correctly returns **`HTTP 400 (kyc_required=True)`**. Updating those fixtures will bring CI back to `15/15` green.

7. **How does your `2^n` exponential backoff work?**  
   > In `apps/accounts/backoff.py`, failed login/OTP attempts are tracked per `(identifier, ip)` in Django cache. After 2 failures, cooldown grows exponentially: `4s → 8s → 16s → 32s ...` capped at `300s`, returning `HTTP 429` with `retry_after` for a live UI countdown.

8. **Why does your Direct Chat use REST polling instead of WebSockets?**  
   > WebSockets require Daphne/Channels + Redis. On Render's free tier, a **6-second visible-tab REST poll** on `ChatThread`/`ChatMessage` gives reliable, persistent chat with zero extra infra cost.

9. **How does one user act as both Buyer and Seller safely?**  
   > Instead of a single `role` enum, `User` has optional `OneToOne` profile tables (`CustomerProfile`, `SellerProfile`, `ManagerProfile`, `AdminProfile`). Manager/Admin permissions stay strictly isolated (`not is_staff`).

10. **What was the SSLCommerz `127.0.0.1:8000` bug you fixed?**  
    > `settings.BACKEND_URL` defaulted to `http://127.0.0.1:8000`, so `if not backend_url:` never triggered on Render. We changed it to `request.build_absolute_uri("/")` with `HTTP_X_FORWARDED_PROTO == "https"` detection.

11. **Why might OTP emails fail in production?**  
    > Render free tier restricts/throttles outbound SMTP (`587`/`465`), and Gmail requires an **App Password**. Production should use an HTTP email API like **Brevo** or **Resend**.

12. **What are your honest limitations?**  
    > Ephemeral Render disk (needs S3/R2), sandbox-only payment/courier keys (Pathao sandbox HTTP timeout), no DGDA legal approval yet for commercial medicine resale, and no load/SUS field study yet.

---

## 4. Pre-Call Checklist (2 Minutes Before Presenting)
- [ ] Both cameras & mics tested; stable internet
- [ ] Close unrelated browser tabs (especially tokens/`.env`/personal Gmail!)
- [ ] Never screen-share `.env` file!
- [ ] Open `ShareBondhon_CSE3292_Presentation.pdf` in fullscreen (`F11` / `Ctrl+L`)
- [ ] Pre-open VS Code with the 6 files above
- [ ] Pre-open `share-bondhon.vercel.app` & `sharebondhon.onrender.com/api/health/` (wake Render from sleep!)
