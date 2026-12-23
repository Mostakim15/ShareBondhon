"""Idempotent management command to seed realistic demo data for Swagger testing."""

from datetime import timedelta
from decimal import Decimal

from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from apps.accounts.models import (
    AdminProfile,
    CustomerProfile,
    ManagerProfile,
    User,
    UserVerification,
)
from apps.addresses.models import Address
from apps.audit_logs.models import AuditLog
from apps.categories.models import Category, SubCategory
from apps.commissions.models import CommissionRate, CommissionTransaction
from apps.complaints.models import Complaint
from apps.inventory.models import Inventory, StockMovement
from apps.notifications.models import Notification
from apps.orders.models import Order, OrderItem, OrderStatusHistory, SellerOrder
from apps.payments.models import Payment, PaymentTransaction
from apps.products.models import (
    BookDetails,
    ClothingDetails,
    MedicineDetails,
    Product,
    ProductImage,
)
from apps.reviews.models import Review
from apps.sellers.models import (
    SellerDocument,
    SellerProfile,
    SellerStatusHistory,
    SellerVerification,
)
from apps.shipping.models import CourierService, Shipment, ShipmentTracking
from apps.wallets.models import FinancialTransaction, SellerWallet
from core.constants import DEFAULT_COMMISSION_RATE

DEMO_PASSWORD = "ShareBondhon@2026!"


class Command(BaseCommand):
    help = "Seed idempotent demo data across all 18 ShareBondhon apps for Swagger testing."

    @transaction.atomic
    def handle(self, *args, **options):
        now = timezone.now()
        today = timezone.localdate()

        def ensure_user(email, username, full_name, phone, *, is_staff=False, is_superuser=False, is_verified=True):
            user = User.objects.filter(email=email).first()
            if user is None:
                user = User(
                    email=email,
                    username=username,
                    tc_accepted=True,
                    is_verified=is_verified,
                    is_active=True,
                    is_staff=is_staff,
                    is_superuser=is_superuser,
                )
                user.set_password(DEMO_PASSWORD)
                user.save()
            CustomerProfile.objects.get_or_create(
                user=user,
                defaults={"full_name": full_name, "phone": phone},
            )
            UserVerification.objects.get_or_create(
                user=user,
                verification_type=UserVerification.VerificationType.EMAIL,
                defaults={
                    "status": UserVerification.Status.VERIFIED if is_verified else UserVerification.Status.PENDING,
                    "verified_at": now if is_verified else None,
                },
            )
            return user

        # 1. Users & Role Profiles
        admin_user = ensure_user(
            "admin@sharebondhon.test",
            "sb_admin",
            "ShareBondhon Admin",
            "01710000001",
            is_staff=True,
            is_superuser=True,
        )
        admin_profile, _ = AdminProfile.objects.get_or_create(
            user=admin_user, defaults={"employee_code": "ADM-001"}
        )

        manager_user = ensure_user(
            "manager@sharebondhon.test",
            "sb_manager",
            "Mahadi Manager",
            "01710000002",
        )
        manager_profile, _ = ManagerProfile.objects.get_or_create(
            user=manager_user,
            defaults={"employee_code": "MGR-001", "designation": "Marketplace Operations Manager"},
        )

        customer_user = ensure_user(
            "customer@sharebondhon.test",
            "rahim_customer",
            "Rahim Ahmed",
            "01711111111",
        )
        unverified_user = ensure_user(
            "unverified@sharebondhon.test",
            "unverified_user",
            "Unverified Tester",
            "01711111199",
            is_verified=False,
        )
        seller_books_user = ensure_user(
            "seller.books@sharebondhon.test",
            "bondhon_books",
            "Karim Uddin",
            "01722222222",
        )
        seller_pharma_user = ensure_user(
            "seller.pharma@sharebondhon.test",
            "safe_pharmacy",
            "Dr. Nusrat Jahan",
            "01733333333",
        )
        seller_pending_user = ensure_user(
            "seller.pending@sharebondhon.test",
            "dhaka_cloth_hub",
            "Sadia Islam",
            "01744444444",
        )

        # 2. Addresses
        customer_addr, _ = Address.objects.get_or_create(
            user=customer_user,
            full_name="Rahim Ahmed",
            district="Dhaka",
            defaults={
                "phone": "01711111111",
                "division": "Dhaka",
                "upazila": "Dhanmondi",
                "area": "Road 27",
                "street_address": "House 14, Flat 3B, Dhanmondi",
                "postal_code": "1209",
                "address_type": Address.AddressType.HOME,
                "is_default": True,
            },
        )
        seller_books_addr, _ = Address.objects.get_or_create(
            user=seller_books_user,
            full_name="Bondhon Books Warehouse",
            district="Dhaka",
            defaults={
                "phone": "01722222222",
                "division": "Dhaka",
                "upazila": "Nilkhet",
                "area": "Book Market",
                "street_address": "Shop 22, 2nd Floor, Nilkhet",
                "postal_code": "1205",
                "address_type": Address.AddressType.BUSINESS,
                "is_default": True,
            },
        )
        seller_pharma_addr, _ = Address.objects.get_or_create(
            user=seller_pharma_user,
            full_name="Safe Pharmacy Counter",
            district="Dhaka",
            defaults={
                "phone": "01733333333",
                "division": "Dhaka",
                "upazila": "Mirpur",
                "area": "Mirpur-10",
                "street_address": "Plot 8, Block C, Mirpur-10",
                "postal_code": "1216",
                "address_type": Address.AddressType.PICKUP,
                "is_default": True,
            },
        )

        # 3. Sellers
        seller_books, _ = SellerProfile.objects.get_or_create(
            user=seller_books_user,
            defaults={
                "business_address": seller_books_addr,
                "shop_name": "Bondhon Books",
                "shop_slug": "bondhon-books",
                "shop_description": "Affordable academic, programming, and story books.",
                "business_type": SellerProfile.BusinessType.SHOP,
                "seller_status": SellerProfile.Status.APPROVED,
                "approved_at": now,
                "approved_by": manager_profile,
            },
        )
        seller_pharma, _ = SellerProfile.objects.get_or_create(
            user=seller_pharma_user,
            defaults={
                "business_address": seller_pharma_addr,
                "shop_name": "Safe Pharmacy",
                "shop_slug": "safe-pharmacy",
                "shop_description": "Licensed pharmacy providing compliant medicines.",
                "business_type": SellerProfile.BusinessType.PHARMACY,
                "seller_status": SellerProfile.Status.APPROVED,
                "approved_at": now,
                "approved_by": manager_profile,
            },
        )
        seller_pending, _ = SellerProfile.objects.get_or_create(
            user=seller_pending_user,
            defaults={
                "shop_name": "Dhaka Cloth Hub",
                "shop_slug": "dhaka-cloth-hub",
                "shop_description": "Clean gently-used men's and kids' clothing.",
                "business_type": SellerProfile.BusinessType.INDIVIDUAL,
                "seller_status": SellerProfile.Status.PENDING,
            },
        )
        SellerDocument.objects.get_or_create(
            seller=seller_pharma,
            document_type=SellerDocument.DocumentType.DRUG_LICENSE,
            defaults={
                "private_file_key": "kyc/safe-pharmacy/drug-license.pdf",
                "document_number_masked": "DL-****-4419",
                "status": SellerDocument.Status.VERIFIED,
                "verified_by": manager_profile,
                "verified_at": now,
            },
        )
        SellerVerification.objects.get_or_create(
            seller=seller_books,
            verification_type="TRADE_LICENSE",
            defaults={
                "status": SellerVerification.Status.APPROVED,
                "reviewed_by": manager_profile,
                "review_notes": "Verified original trade license.",
                "reviewed_at": now,
            },
        )
        SellerStatusHistory.objects.get_or_create(
            seller=seller_books,
            new_status=SellerProfile.Status.APPROVED,
            defaults={"changed_by": manager_user, "old_status": "PENDING", "reason": "Approved demo seller."},
        )
        SellerStatusHistory.objects.get_or_create(
            seller=seller_pending,
            new_status=SellerProfile.Status.PENDING,
            defaults={"changed_by": seller_pending_user, "old_status": "", "reason": "Waiting manager review."},
        )

        # Wallets
        wallet_books, _ = SellerWallet.objects.get_or_create(
            seller=seller_books,
            defaults={"available_balance": Decimal("1800.00"), "pending_balance": Decimal("450.00")},
        )
        wallet_pharma, _ = SellerWallet.objects.get_or_create(
            seller=seller_pharma,
            defaults={"available_balance": Decimal("900.00"), "pending_balance": Decimal("0.00")},
        )

        # 4. Categories & SubCategories
        cat_books, _ = Category.objects.get_or_create(
            slug="books",
            defaults={"name": "Books", "description": "Academic, story, and programming books."},
        )
        cat_clothes, _ = Category.objects.get_or_create(
            slug="clothes",
            defaults={"name": "Clothes", "description": "Men's, women's, and kids' clothing."},
        )
        cat_medicine, _ = Category.objects.get_or_create(
            slug="medicine",
            defaults={"name": "Medicine", "description": "Legally compliant medicines and OTC items."},
        )

        sub_prog, _ = SubCategory.objects.get_or_create(
            category=cat_books, slug="programming-books", defaults={"name": "Programming Books"}
        )
        sub_acad, _ = SubCategory.objects.get_or_create(
            category=cat_books, slug="academic-books", defaults={"name": "Academic Books"}
        )
        sub_mens, _ = SubCategory.objects.get_or_create(
            category=cat_clothes, slug="mens-clothing", defaults={"name": "Men's Clothing"}
        )
        sub_tablets, _ = SubCategory.objects.get_or_create(
            category=cat_medicine, slug="tablets", defaults={"name": "Tablets"}
        )

        # 5. Products + Details + Images + Inventory
        prod_book, _ = Product.objects.get_or_create(
            seller=seller_books,
            slug="clean-code-used",
            defaults={
                "subcategory": sub_prog,
                "title": "Clean Code (Used Paperback)",
                "description": "Well-kept copy of Robert C. Martin's Clean Code.",
                "brand": "Pearson",
                "condition": Product.Condition.GOOD,
                "price": Decimal("500.00"),
                "status": Product.Status.PUBLISHED,
                "published_at": now,
            },
        )
        BookDetails.objects.get_or_create(
            product=prod_book,
            defaults={
                "author": "Robert C. Martin",
                "publisher": "Prentice Hall",
                "isbn": "9780132350884",
                "edition": "1st",
                "publication_year": 2008,
                "language": "English",
                "pages": 464,
            },
        )
        ProductImage.objects.get_or_create(
            product=prod_book,
            display_order=0,
            defaults={"image_key": "products/clean-code/front.jpg", "alt_text": "Clean Code cover", "is_primary": True},
        )
        inv_book, _ = Inventory.objects.get_or_create(
            product=prod_book, defaults={"available_quantity": 12, "reserved_quantity": 0, "sold_quantity": 1}
        )

        prod_med, _ = Product.objects.get_or_create(
            seller=seller_pharma,
            slug="napa-500mg-strip",
            defaults={
                "subcategory": sub_tablets,
                "title": "Napa 500mg (10 Tablets Strip)",
                "description": "Standard Paracetamol 500mg strip from licensed pharmacy.",
                "brand": "Beximco",
                "condition": Product.Condition.NEW,
                "price": Decimal("20.00"),
                "status": Product.Status.PUBLISHED,
                "published_at": now,
            },
        )
        MedicineDetails.objects.get_or_create(
            product=prod_med,
            defaults={
                "generic_name": "Paracetamol",
                "manufacturer": "Beximco Pharmaceuticals",
                "batch_number": "BXM-2026-88",
                "manufacturing_date": today - timedelta(days=60),
                "expiry_date": today + timedelta(days=540),
                "storage_instruction": "Store below 30C in a dry place.",
                "dosage_form": "Tablet",
                "strength": "500mg",
                "prescription_required": False,
            },
        )
        inv_med, _ = Inventory.objects.get_or_create(
            product=prod_med, defaults={"available_quantity": 100, "reserved_quantity": 0, "sold_quantity": 5}
        )

        prod_shirt, _ = Product.objects.get_or_create(
            seller=seller_books,
            slug="cotton-oxford-shirt-pending",
            defaults={
                "subcategory": sub_mens,
                "title": "Cotton Oxford Shirt (Pending Review)",
                "description": "Like-new navy blue cotton shirt awaiting manager approval.",
                "brand": "Aarong",
                "condition": Product.Condition.LIKE_NEW,
                "price": Decimal("350.00"),
                "status": Product.Status.PENDING_REVIEW,
            },
        )
        ClothingDetails.objects.get_or_create(
            product=prod_shirt,
            defaults={
                "size": "L",
                "color": "Navy Blue",
                "material": "100% Cotton",
                "gender": "Men",
                "age_group": "Adult",
                "fit_type": "Regular",
            },
        )
        Inventory.objects.get_or_create(
            product=prod_shirt, defaults={"available_quantity": 3, "reserved_quantity": 0}
        )

        StockMovement.objects.get_or_create(
            inventory=inv_book,
            movement_type=StockMovement.MovementType.RESTOCK,
            note="Initial demo stock",
            defaults={"quantity_delta": 12, "actor": seller_books_user},
        )
        StockMovement.objects.get_or_create(
            inventory=inv_med,
            movement_type=StockMovement.MovementType.RESTOCK,
            note="Initial pharmacy stock",
            defaults={"quantity_delta": 100, "actor": seller_pharma_user},
        )

        # 6. Commission Rate (Global 10%)
        comm_rate, _ = CommissionRate.objects.get_or_create(
            category=None,
            rate=DEFAULT_COMMISSION_RATE,
            defaults={
                "effective_from": now - timedelta(days=30),
                "is_active": True,
                "created_by": admin_profile,
            },
        )

        # 7. Courier Service
        courier, _ = CourierService.objects.get_or_create(
            slug="steadfast-bd",
            defaults={
                "name": "Steadfast Courier",
                "website": "https://steadfast.com.bd",
                "tracking_url_template": "https://steadfast.com.bd/t/{tracking_number}",
                "is_active": True,
            },
        )

        # 8. Sample Delivered Order (for Reviews, Payments, Shipping, Commissions, Complaints)
        order, _ = Order.objects.get_or_create(
            order_number="ORD-DEMO-0001",
            defaults={
                "customer": customer_user.customer_profile,
                "subtotal": Decimal("500.00"),
                "shipping_total": Decimal("60.00"),
                "discount_total": Decimal("0.00"),
                "grand_total": Decimal("560.00"),
                "order_status": Order.OrderStatus.DELIVERED,
                "payment_status": Order.PaymentStatus.PAID,
                "shipping_address_snapshot": customer_addr.to_snapshot(),
            },
        )
        seller_order, _ = SellerOrder.objects.get_or_create(
            order=order,
            seller=seller_books,
            defaults={
                "subtotal": Decimal("500.00"),
                "shipping_charge": Decimal("60.00"),
                "commission_amount": Decimal("50.00"),
                "seller_earning": Decimal("450.00"),
                "status": Order.OrderStatus.DELIVERED,
            },
        )
        order_item, _ = OrderItem.objects.get_or_create(
            seller_order=seller_order,
            product=prod_book,
            defaults={
                "product_title": prod_book.title,
                "unit_price": prod_book.price,
                "quantity": 1,
                "subtotal": Decimal("500.00"),
                "product_snapshot": {"id": str(prod_book.id), "title": prod_book.title},
            },
        )
        OrderStatusHistory.objects.get_or_create(
            order=order,
            new_status=Order.OrderStatus.DELIVERED,
            defaults={"manager": manager_profile, "old_status": "SHIPPED", "note": "Delivered to Rahim."},
        )
        CommissionTransaction.objects.get_or_create(
            order_item=order_item,
            defaults={
                "seller": seller_books,
                "commission_rate": comm_rate,
                "rate_snapshot": Decimal("10.00"),
                "sale_amount": Decimal("500.00"),
                "commission_amount": Decimal("50.00"),
                "seller_earning": Decimal("450.00"),
                "transaction_type": "SALE",
                "status": CommissionTransaction.Status.SETTLED,
            },
        )
        FinancialTransaction.objects.get_or_create(
            wallet=wallet_books,
            reference_id=seller_order.id,
            transaction_type="EARNING_RELEASED",
            defaults={
                "amount": Decimal("450.00"),
                "balance_after": Decimal("1800.00"),
                "reference_type": "SellerOrder",
                "status": "COMPLETED",
            },
        )

        # Payment & Shipment
        payment, _ = Payment.objects.get_or_create(
            order=order,
            defaults={
                "payment_method": Payment.Method.BKASH,
                "amount": Decimal("560.00"),
                "status": Payment.Status.PAID,
                "paid_at": now,
            },
        )
        PaymentTransaction.objects.get_or_create(
            provider_transaction_id="BKASH-DEMO-TXN-001",
            defaults={
                "payment": payment,
                "transaction_type": "CAPTURE",
                "amount": Decimal("560.00"),
                "status": "SUCCESS",
            },
        )
        shipment, _ = Shipment.objects.get_or_create(
            courier=courier,
            tracking_number="STF-DEMO-10001",
            defaults={
                "seller_order": seller_order,
                "booked_by": manager_profile,
                "pickup_address_snapshot": seller_books_addr.to_snapshot(),
                "drop_address_snapshot": customer_addr.to_snapshot(),
                "delivery_charge": Decimal("60.00"),
                "shipment_status": Shipment.Status.DELIVERED,
                "booked_at": now - timedelta(days=2),
                "delivered_at": now,
            },
        )
        ShipmentTracking.objects.get_or_create(
            shipment=shipment,
            status="DELIVERED",
            defaults={
                "location": "Dhanmondi, Dhaka",
                "description": "Parcel received by customer.",
                "event_time": now,
            },
        )

        # Review, Complaint, Notification, AuditLog
        Review.objects.get_or_create(
            order_item=order_item,
            defaults={
                "customer": customer_user.customer_profile,
                "product": prod_book,
                "rating": 5,
                "comment": "Clean pages and fast delivery!",
            },
        )
        complaint, _ = Complaint.objects.get_or_create(
            reporter=customer_user,
            complaint_type="DELIVERY_DELAY",
            defaults={
                "against_user": seller_books_user,
                "order": order,
                "product": prod_book,
                "description": "Demo open complaint for manager resolution testing.",
                "status": Complaint.Status.OPEN,
            },
        )
        notif, _ = Notification.objects.get_or_create(
            user=customer_user,
            title="Welcome to ShareBondhon!",
            defaults={
                "message": "Your demo customer account is ready for Swagger API testing.",
                "notification_type": "SYSTEM",
            },
        )
        audit, _ = AuditLog.objects.get_or_create(
            action="DEMO_SEED",
            target_type="SellerProfile",
            target_id=str(seller_books.id),
            defaults={
                "actor": manager_user,
                "old_values": {"seller_status": "PENDING"},
                "new_values": {"seller_status": "APPROVED"},
            },
        )

        # Print exact UUIDs so SWAGGER_TESTING_GUIDE.txt can reference live records
        self.stdout.write(self.style.SUCCESS("Demo data seeded successfully!"))
        rows = [
            ("DEMO_PASSWORD", DEMO_PASSWORD),
            ("admin_user.id", admin_user.id),
            ("manager_user.id", manager_user.id),
            ("customer_user.id", customer_user.id),
            ("unverified_user.id", unverified_user.id),
            ("seller_books_user.id", seller_books_user.id),
            ("seller_pharma_user.id", seller_pharma_user.id),
            ("seller_pending_user.id", seller_pending_user.id),
            ("customer_addr.id", customer_addr.id),
            ("seller_books_addr.id", seller_books_addr.id),
            ("seller_books.id", seller_books.id),
            ("seller_pharma.id", seller_pharma.id),
            ("seller_pending.id", seller_pending.id),
            ("cat_books.id", cat_books.id),
            ("cat_clothes.id", cat_clothes.id),
            ("cat_medicine.id", cat_medicine.id),
            ("sub_prog.id", sub_prog.id),
            ("sub_acad.id", sub_acad.id),
            ("sub_mens.id", sub_mens.id),
            ("sub_tablets.id", sub_tablets.id),
            ("prod_book.id", prod_book.id),
            ("prod_med.id", prod_med.id),
            ("prod_shirt_pending.id", prod_shirt.id),
            ("courier.id", courier.id),
            ("order.id", order.id),
            ("order.order_number", order.order_number),
            ("seller_order.id", seller_order.id),
            ("order_item.id", order_item.id),
            ("payment.id", payment.id),
            ("shipment.id", shipment.id),
            ("shipment.tracking_number", shipment.tracking_number),
            ("complaint.id", complaint.id),
            ("notif.id", notif.id),
            ("audit.id", audit.id),
            ("wallet_books.id", wallet_books.id),
            ("wallet_pharma.id", wallet_pharma.id),
        ]
        for key, value in rows:
            self.stdout.write(f"{key}={value}")
