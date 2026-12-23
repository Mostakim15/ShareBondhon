# Database Design Summary

All primary keys are UUIDv4 (`UUIDField`). Monetary amounts use `DecimalField(max_digits=12/14, decimal_places=2)`. Snapshots (`shipping_address_snapshot`, `product_snapshot`, `pickup_address_snapshot`, `drop_address_snapshot`, `provider_response`, `old_values`, `new_values`) use `JSONField` (`JSONB` in PostgreSQL).

## Module-to-Table Mapping

| App | Database Tables |
| --- | --- |
| `accounts` | `users`, `customer_profiles`, `manager_profiles`, `admin_profiles`, `user_verifications`, `email_otps` |
| `addresses` | `addresses` |
| `sellers` | `seller_profiles`, `seller_documents`, `seller_verifications`, `seller_status_history` |
| `categories` | `categories`, `subcategories` |
| `products` | `products`, `product_images`, `medicine_details`, `book_details`, `cloth_details`, `product_reviews`, `product_status_history` |
| `inventory` | `product_inventory`, `stock_movements`, `stock_reservations` |
| `cart` | `carts`, `cart_items` |
| `wishlist` | `wishlists`, `wishlist_items` |
| `orders` | `orders`, `seller_orders`, `order_items`, `order_status_history` |
| `payments` | `payments`, `payment_transactions`, `refunds` |
| `shipping` | `courier_services`, `shipments`, `shipment_tracking` |
| `commissions` | `commission_rates`, `commission_transactions` |
| `wallets` | `seller_wallets`, `seller_payouts`, `financial_transactions` |
| `reviews` | `reviews`, `seller_reviews` |
| `complaints` | `complaints`, `complaint_responses` |
| `notifications` | `notifications`, `notification_preferences` |
| `audit_logs` | `audit_logs` |
| `dashboard` | *(No tables — aggregates live data)* |

## Database Constraints & Indexes

- Non-negative checks on prices, stock (`available_quantity`, `reserved_quantity`, `sold_quantity`), order totals, payments, shipments, commissions, and wallet balances.
- Positive checks on cart/order item quantities, refund amounts, payout amounts, and book pages.
- Date window checks on `medicine_details` (`expiry_date > manufacturing_date`) and `commission_rates` (`effective_until > effective_from`).
- Rating range check (`1..5`) on `reviews` and `seller_reviews`.
- Indexes on common filter/join paths (`products`, `orders`, `seller_orders`, `shipments`, `commission_transactions`, `notifications`, `shipment_tracking`, `audit_logs`).
