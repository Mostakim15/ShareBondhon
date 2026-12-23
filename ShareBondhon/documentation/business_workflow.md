# Core Business Workflows

## 1. Unified Customer & Seller Onboarding

1. Customer registers via `POST /api/v1/accounts/register/customer/`.
2. Six-digit hashed OTP is emailed (5-minute expiry, 5 max attempts, 60s resend cooldown).
3. Customer verifies OTP via `POST /api/v1/accounts/email/verify/` and receives JWTs carrying `roles: ["CUSTOMER"]`.
4. Same user can later apply as a seller via `POST /api/v1/sellers/apply/` (or register directly via `/register/seller/` which creates both `CustomerProfile` and pending `SellerProfile`).
5. Manager reviews via `PATCH /api/v1/sellers/manage/{id}/approve|reject|suspend/`. Approval provisions a `SellerWallet`, logs `SellerStatusHistory`, writes an `AuditLog`, creates an in-app `Notification`, and emails the seller.

## 2. Product Listing & Medicine Compliance

1. Approved seller creates a `DRAFT` product with optional `medicine_details`, `book_details`, or `clothing_details` plus `initial_stock`.
2. Expired medicine dates are rejected immediately at validation time.
3. Seller submits via `POST /api/v1/products/{id}/submit/` -> `PENDING_REVIEW`.
4. Manager approves via `PATCH /api/v1/products/{id}/approve/` (re-checking medicine expiry) -> `PUBLISHED`.

## 3. Multi-Vendor Checkout, 10% Commission & Wallet Ledger

1. Customer adds products from one or more sellers into a single `Cart`.
2. `POST /api/v1/orders/checkout/` runs atomically:
   - Snapshots the chosen shipping `Address`.
   - Creates one parent `Order` and splits items into one `SellerOrder` per seller.
   - Reserves inventory (`available_quantity -> reserved_quantity`) and logs `StockMovement` + `StockReservation`.
   - Snapshots each item and calculates commission (active category rate, global rate, or default **10.00%**).
   - Credits `pending_balance` in each seller's `SellerWallet` and records a `FinancialTransaction`.
   - Clears the cart and notifies customer and sellers.
3. Cancelling an order (`POST /api/v1/orders/{id}/cancel/`) releases all active stock reservations back to `available_quantity`.
