# ShareBondhon Architecture Guide

## Overview

ShareBondhon (শেয়ারবন্ধন) is a modular multi-vendor marketplace backend built with **Django 6**, **Django REST Framework**, **JWT (`djangorestframework-simplejwt`)**, **OpenAPI (`drf-spectacular`)**, and **PostgreSQL-ready UUID schema** (SQLite default for fast local dev/testing).

## Project Structure

```text
ShareBondhon/
├── config/                  # Settings, URLs, ASGI, WSGI
├── core/                    # Shared UUID/Timestamp abstract models, permissions, pagination, utils, admin site
├── apps/                    # 18 modular business domain apps
│   ├── accounts/            # Custom UUID User, multi-role profiles, OTP, JWT auth, verifications
│   ├── addresses/           # Customer delivery & seller pickup/business addresses
│   ├── sellers/             # Seller onboarding, documents, verification, manager approvals
│   ├── categories/          # Categories & subcategories (soft archive)
│   ├── products/            # Core listings, images, Medicine/Book/Clothing details, approvals
│   ├── inventory/           # Available/reserved/sold stock, reservations, movement ledger
│   ├── cart/                # Multi-vendor shopping cart
│   ├── wishlist/            # Wishlists & move-to-cart
│   ├── orders/              # Checkout, seller sub-orders, cancellations, tracking
│   ├── payments/            # Payment initiation, verification, transactions, refunds
│   ├── shipping/            # Couriers, shipments, booking, tracking events
│   ├── commissions/         # 10% default commission rates, overrides, revenue reports
│   ├── wallets/             # Seller balances, financial transaction ledger, payout requests
│   ├── reviews/             # Verified purchase product reviews & seller ratings
│   ├── complaints/          # Complaints, responses, manager resolution
│   ├── notifications/       # In-app notifications & preferences
│   ├── audit_logs/          # Immutable audit trail for sensitive actions
│   └── dashboard/           # Manager KPI overview & reports (no business tables)
├── documentation/           # Architecture, database design, workflows, API notes
├── manage.py
├── requirements.txt
├── requirements-dev.txt
├── requirements-prod.txt
└── pytest.ini
```

## Key Engineering Decisions

1. **Multi-role identity via profile tables (ERD aligned)**: Users do not have a restrictive single `role` column. One account can hold `CustomerProfile` and `SellerProfile` simultaneously. `ManagerProfile` grants manager API access without Django admin privileges. `AdminProfile` / `is_staff` controls Django admin access.
2. **UUID primary keys**: All tables inherit `core.models.UUIDModel` for safe public identifiers and PostgreSQL compatibility.
3. **Business logic in `services.py`**: Stock reservation/release, multi-vendor checkout splitting, seller status transitions, commission calculation, wallet ledger updates, and audit logging run inside `transaction.atomic()` with `select_for_update()` where race conditions matter.
4. **Dual database readiness**: Defaults to local SQLite via `DATABASE_URL` fallback so anyone can run immediately; switch to PostgreSQL by setting `DATABASE_URL=postgres://user:pass@host:5432/dbname` and installing `requirements-prod.txt`.
5. **Medicine safety compliance**: `MedicineDetails` enforces `expiry_date > manufacturing_date` at the database level and rejects expired medicines at both listing and manager-approval stages.

## Future Expansion Apps

Planned future modules from the CSE 3292 proposal (not yet needed for marketplace MVP):
`donations`, `exchanges`, `organizations`, `chat`, `coupons`, `referrals`, `loyalty`, `support`, `recommendations`, `fraud_detection`.
