# API Documentation

Interactive OpenAPI documentation is generated automatically by `drf-spectacular`:

- **Swagger UI:** `/api/docs/`
- **ReDoc UI:** `/api/redoc/`
- **Raw OpenAPI Schema:** `/api/schema/`
- **Health Check:** `/api/health/`

All API routes are versioned under `/api/v1/`:

| Prefix | Module |
| --- | --- |
| `/api/v1/accounts/` | Registration, OTP verification, JWT login/refresh/logout, profile, password reset, verifications |
| `/api/v1/addresses/` | User address book CRUD + `set-default` |
| `/api/v1/sellers/` | Seller apply, shop profile, documents, verifications, history, manager review |
| `/api/v1/categories/` | Categories & subcategories CRUD |
| `/api/v1/products/` | Browse/search/filter/sort, seller CRUD, submit, images, manager pending/approve/reject |
| `/api/v1/inventory/` | Stock list, detail, adjust, history |
| `/api/v1/cart/` | Multi-vendor cart view & item CRUD |
| `/api/v1/wishlist/` | Wishlist view, add/remove items, move-to-cart |
| `/api/v1/orders/` | Checkout, customer orders, cancel, tracking, seller sub-orders |
| `/api/v1/payments/` | Initiate, verify, history, detail, refund |
| `/api/v1/shipping/` | Couriers, shipments, booking, public tracking |
| `/api/v1/commissions/` | Rates, my-earnings, history, revenue report |
| `/api/v1/wallets/` | My wallet, ledger transactions, payout request, payout history |
| `/api/v1/reviews/` | Verified purchase product reviews & seller reviews |
| `/api/v1/complaints/` | File complaint, my complaints, manager list & resolve |
| `/api/v1/notifications/` | List, mark read, read all, preferences |
| `/api/v1/audit-logs/` | Read-only immutable manager/admin audit logs |
| `/api/v1/dashboard/` | Overview KPIs, sales report, seller performance report |

Authenticate requests with `Authorization: Bearer <access_token>`.
