"""Idempotent management command to seed rich demo data across all 18 ShareBondhon apps."""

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
    help = "Seed rich idempotent demo data across all 18 ShareBondhon apps."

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
            "admin@sharebondhon.test", "sb_admin", "ShareBondhon Admin", "01710000001",
            is_staff=True, is_superuser=True,
        )
        admin_profile, _ = AdminProfile.objects.get_or_create(
            user=admin_user, defaults={"employee_code": "ADM-001"}
        )
        manager_user = ensure_user(
            "manager@sharebondhon.test", "sb_manager", "Mahadi Manager", "01710000002",
        )
        manager_profile, _ = ManagerProfile.objects.get_or_create(
            user=manager_user,
            defaults={"employee_code": "MGR-001", "designation": "Marketplace Operations Manager"},
        )
        customer_user = ensure_user(
            "customer@sharebondhon.test", "rahim_customer", "Rahim Ahmed", "01711111111",
        )
        customer2_user = ensure_user(
            "nadia@sharebondhon.test", "nadia_buyer", "Nadia Rahman", "01711111122",
        )
        unverified_user = ensure_user(
            "unverified@sharebondhon.test", "unverified_user", "Unverified Tester", "01711111199",
            is_verified=False,
        )
        seller_books_user = ensure_user(
            "seller.books@sharebondhon.test", "bondhon_books", "Karim Uddin", "01722222222",
        )
        seller_pharma_user = ensure_user(
            "seller.pharma@sharebondhon.test", "safe_pharmacy", "Dr. Nusrat Jahan", "01733333333",
        )
        seller_campus_user = ensure_user(
            "seller.campus@sharebondhon.test", "campus_share", "Tanvir Hasan", "01755555555",
        )
        seller_pending_user = ensure_user(
            "seller.pending@sharebondhon.test", "dhaka_cloth_hub", "Sadia Islam", "01744444444",
        )

        # 2. Addresses
        customer_addr, _ = Address.objects.get_or_create(
            user=customer_user, full_name="Rahim Ahmed", district="Dhaka",
            defaults={
                "phone": "01711111111", "division": "Dhaka", "upazila": "Dhanmondi",
                "area": "Road 27", "street_address": "House 14, Flat 3B, Dhanmondi",
                "postal_code": "1209", "address_type": Address.AddressType.HOME, "is_default": True,
            },
        )
        Address.objects.get_or_create(
            user=customer2_user, full_name="Nadia Rahman", district="Chattogram",
            defaults={
                "phone": "01711111122", "division": "Chattogram", "upazila": "Panchlaish",
                "area": "GEC Circle", "street_address": "Road 4, House 9, GEC",
                "postal_code": "4203", "address_type": Address.AddressType.HOME, "is_default": True,
            },
        )
        seller_books_addr, _ = Address.objects.get_or_create(
            user=seller_books_user, full_name="Bondhon Books Warehouse", district="Dhaka",
            defaults={
                "phone": "01722222222", "division": "Dhaka", "upazila": "Nilkhet",
                "area": "Book Market", "street_address": "Shop 22, 2nd Floor, Nilkhet",
                "postal_code": "1205", "address_type": Address.AddressType.BUSINESS, "is_default": True,
            },
        )
        seller_pharma_addr, _ = Address.objects.get_or_create(
            user=seller_pharma_user, full_name="Safe Pharmacy Counter", district="Dhaka",
            defaults={
                "phone": "01733333333", "division": "Dhaka", "upazila": "Mirpur",
                "area": "Mirpur-10", "street_address": "Plot 8, Block C, Mirpur-10",
                "postal_code": "1216", "address_type": Address.AddressType.PICKUP, "is_default": True,
            },
        )
        seller_campus_addr, _ = Address.objects.get_or_create(
            user=seller_campus_user, full_name="Campus Share Desk", district="Dhaka",
            defaults={
                "phone": "01755555555", "division": "Dhaka", "upazila": "Badda",
                "area": "Merul Badda", "street_address": "House 19, Road 2, Merul Badda",
                "postal_code": "1212", "address_type": Address.AddressType.PICKUP, "is_default": True,
            },
        )

        # 3. Sellers
        seller_books, _ = SellerProfile.objects.get_or_create(
            user=seller_books_user,
            defaults={
                "business_address": seller_books_addr, "shop_name": "Bondhon Books",
                "shop_slug": "bondhon-books",
                "shop_description": "Affordable academic, programming, and story books.",
                "business_type": SellerProfile.BusinessType.SHOP,
                "seller_status": SellerProfile.Status.APPROVED,
                "approved_at": now, "approved_by": manager_profile,
            },
        )
        seller_pharma, _ = SellerProfile.objects.get_or_create(
            user=seller_pharma_user,
            defaults={
                "business_address": seller_pharma_addr, "shop_name": "Safe Pharmacy",
                "shop_slug": "safe-pharmacy",
                "shop_description": "Licensed pharmacy providing compliant medicines.",
                "business_type": SellerProfile.BusinessType.PHARMACY,
                "seller_status": SellerProfile.Status.APPROVED,
                "approved_at": now, "approved_by": manager_profile,
            },
        )
        seller_campus, _ = SellerProfile.objects.get_or_create(
            user=seller_campus_user,
            defaults={
                "business_address": seller_campus_addr, "shop_name": "Campus Share",
                "shop_slug": "campus-share",
                "shop_description": "Gently used student gadgets, clothes, and essentials.",
                "business_type": SellerProfile.BusinessType.INDIVIDUAL,
                "seller_status": SellerProfile.Status.APPROVED,
                "approved_at": now, "approved_by": manager_profile,
            },
        )
        seller_pending, _ = SellerProfile.objects.get_or_create(
            user=seller_pending_user,
            defaults={
                "shop_name": "Dhaka Cloth Hub", "shop_slug": "dhaka-cloth-hub",
                "shop_description": "Clean gently-used men's and kids' clothing.",
                "business_type": SellerProfile.BusinessType.INDIVIDUAL,
                "seller_status": SellerProfile.Status.PENDING,
            },
        )
        SellerDocument.objects.get_or_create(
            seller=seller_pharma, document_type=SellerDocument.DocumentType.DRUG_LICENSE,
            defaults={
                "private_file_key": "kyc/safe-pharmacy/drug-license.pdf",
                "document_number_masked": "DL-****-4419",
                "status": SellerDocument.Status.VERIFIED,
                "verified_by": manager_profile, "verified_at": now,
            },
        )
        SellerDocument.objects.get_or_create(
            seller=seller_campus, document_type=SellerDocument.DocumentType.NID,
            defaults={
                "private_file_key": "kyc/campus-share/nid.pdf",
                "document_number_masked": "NID-****-7821",
                "status": SellerDocument.Status.VERIFIED,
                "verified_by": manager_profile, "verified_at": now,
            },
        )
        SellerVerification.objects.get_or_create(
            seller=seller_books, verification_type="TRADE_LICENSE",
            defaults={
                "status": SellerVerification.Status.APPROVED,
                "reviewed_by": manager_profile, "review_notes": "Verified original trade license.",
                "reviewed_at": now,
            },
        )
        SellerStatusHistory.objects.get_or_create(
            seller=seller_books, new_status=SellerProfile.Status.APPROVED,
            defaults={"changed_by": manager_user, "old_status": "PENDING", "reason": "Approved demo seller."},
        )
        SellerStatusHistory.objects.get_or_create(
            seller=seller_campus, new_status=SellerProfile.Status.APPROVED,
            defaults={"changed_by": manager_user, "old_status": "PENDING", "reason": "Approved student seller."},
        )
        SellerStatusHistory.objects.get_or_create(
            seller=seller_pending, new_status=SellerProfile.Status.PENDING,
            defaults={"changed_by": seller_pending_user, "old_status": "", "reason": "Waiting manager review."},
        )

        # Wallets
        wallet_books, _ = SellerWallet.objects.get_or_create(
            seller=seller_books,
            defaults={"available_balance": Decimal("1800.00"), "pending_balance": Decimal("450.00")},
        )
        SellerWallet.objects.get_or_create(
            seller=seller_pharma,
            defaults={"available_balance": Decimal("900.00"), "pending_balance": Decimal("0.00")},
        )
        SellerWallet.objects.get_or_create(
            seller=seller_campus,
            defaults={"available_balance": Decimal("1350.00"), "pending_balance": Decimal("220.00")},
        )

        # 4. Categories & SubCategories
        cat_books, _ = Category.objects.get_or_create(
            slug="books", defaults={"name": "Books", "description": "Academic, story, and programming books."}
        )
        cat_clothes, _ = Category.objects.get_or_create(
            slug="clothes", defaults={"name": "Clothes", "description": "Men's, women's, and kids' clothing."}
        )
        cat_medicine, _ = Category.objects.get_or_create(
            slug="medicine", defaults={"name": "Medicine", "description": "Legally compliant medicines and OTC items."}
        )
        cat_electronics, _ = Category.objects.get_or_create(
            slug="second-hand-essentials",
            defaults={"name": "Second-Hand Essentials", "description": "Reused calculators, lamps, and student tools."},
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
        sub_kids, _ = SubCategory.objects.get_or_create(
            category=cat_clothes, slug="kids-clothing", defaults={"name": "Kids Clothing"}
        )
        sub_tablets, _ = SubCategory.objects.get_or_create(
            category=cat_medicine, slug="tablets", defaults={"name": "Tablets"}
        )
        sub_capsules, _ = SubCategory.objects.get_or_create(
            category=cat_medicine, slug="capsules", defaults={"name": "Capsules"}
        )
        sub_calc, _ = SubCategory.objects.get_or_create(
            category=cat_electronics, slug="calculators", defaults={"name": "Calculators"}
        )
        sub_lamps, _ = SubCategory.objects.get_or_create(
            category=cat_electronics, slug="study-lamps", defaults={"name": "Study Lamps"}
        )

        # 5. Products (8 PUBLISHED across all 4 badge categories + 2 PENDING_REVIEW)
        prod_book, _ = Product.objects.get_or_create(
            seller=seller_books, slug="clean-code-used",
            defaults={
                "subcategory": sub_prog, "title": "Clean Code (Used Paperback)",
                "description": "Well-kept copy of Robert C. Martin's Clean Code.",
                "brand": "Pearson", "condition": Product.Condition.GOOD,
                "price": Decimal("500.00"), "status": Product.Status.PUBLISHED, "published_at": now,
            },
        )
        BookDetails.objects.get_or_create(
            product=prod_book,
            defaults={
                "author": "Robert C. Martin", "publisher": "Prentice Hall",
                "isbn": "9780132350884", "edition": "1st", "publication_year": 2008,
                "language": "English", "pages": 464,
            },
        )
        ProductImage.objects.get_or_create(
            product=prod_book, display_order=0,
            defaults={"image_key": "products/clean-code/front.jpg", "alt_text": "Clean Code cover", "is_primary": True},
        )
        inv_book, _ = Inventory.objects.get_or_create(
            product=prod_book, defaults={"available_quantity": 12, "reserved_quantity": 0, "sold_quantity": 1}
        )

        prod_python, _ = Product.objects.get_or_create(
            seller=seller_books, slug="python-crash-course-3rd",
            defaults={
                "subcategory": sub_prog, "title": "Python Crash Course (3rd Edition)",
                "description": "Project-based introduction to Python programming. Clean pages, zero highlights.",
                "brand": "No Starch Press", "condition": Product.Condition.LIKE_NEW,
                "price": Decimal("450.00"), "status": Product.Status.PUBLISHED, "published_at": now,
            },
        )
        BookDetails.objects.get_or_create(
            product=prod_python,
            defaults={
                "author": "Eric Matthes", "publisher": "No Starch Press",
                "isbn": "9781718502703", "edition": "3rd", "publication_year": 2023,
                "language": "English", "pages": 552,
            },
        )
        Inventory.objects.get_or_create(product=prod_python, defaults={"available_quantity": 7})

        prod_med, _ = Product.objects.get_or_create(
            seller=seller_pharma, slug="napa-500mg-strip",
            defaults={
                "subcategory": sub_tablets, "title": "Napa 500mg (10 Tablets Strip)",
                "description": "Standard Paracetamol 500mg strip from licensed pharmacy.",
                "brand": "Beximco", "condition": Product.Condition.NEW,
                "price": Decimal("20.00"), "status": Product.Status.PUBLISHED, "published_at": now,
            },
        )
        MedicineDetails.objects.get_or_create(
            product=prod_med,
            defaults={
                "generic_name": "Paracetamol", "manufacturer": "Beximco Pharmaceuticals",
                "batch_number": "BXM-2026-88", "manufacturing_date": today - timedelta(days=60),
                "expiry_date": today + timedelta(days=540), "storage_instruction": "Store below 30C in a dry place.",
                "dosage_form": "Tablet", "strength": "500mg", "prescription_required": False,
            },
        )
        inv_med, _ = Inventory.objects.get_or_create(
            product=prod_med, defaults={"available_quantity": 100, "reserved_quantity": 0, "sold_quantity": 5}
        )

        prod_seclo, _ = Product.objects.get_or_create(
            seller=seller_pharma, slug="seclo-20mg-capsule-strip",
            defaults={
                "subcategory": sub_capsules, "title": "Seclo 20mg Capsule (10 Capsules)",
                "description": "Omeprazole 20mg verified capsule strip handled under pharmacy supervision.",
                "brand": "Square", "condition": Product.Condition.NEW,
                "price": Decimal("70.00"), "status": Product.Status.PUBLISHED, "published_at": now,
            },
        )
        MedicineDetails.objects.get_or_create(
            product=prod_seclo,
            defaults={
                "generic_name": "Omeprazole", "manufacturer": "Square Pharmaceuticals",
                "batch_number": "SQ-2026-41", "manufacturing_date": today - timedelta(days=45),
                "expiry_date": today + timedelta(days=600), "storage_instruction": "Keep away from moisture.",
                "dosage_form": "Capsule", "strength": "20mg", "prescription_required": True,
            },
        )
        Inventory.objects.get_or_create(product=prod_seclo, defaults={"available_quantity": 40})

        prod_panjabi, _ = Product.objects.get_or_create(
            seller=seller_campus, slug="cotton-panjabi-classic",
            defaults={
                "subcategory": sub_mens, "title": "Classic Cotton Panjabi (Off-White)",
                "description": "Clean gently worn cotton panjabi, washed and ready to wear.",
                "brand": "Aarong", "condition": Product.Condition.LIKE_NEW,
                "price": Decimal("480.00"), "status": Product.Status.PUBLISHED, "published_at": now,
            },
        )
        ClothingDetails.objects.get_or_create(
            product=prod_panjabi,
            defaults={
                "size": "L", "color": "Off-White", "material": "100% Cotton",
                "gender": "Men", "age_group": "Adult", "fit_type": "Regular",
            },
        )
        Inventory.objects.get_or_create(product=prod_panjabi, defaults={"available_quantity": 4})

        prod_hoodie, _ = Product.objects.get_or_create(
            seller=seller_campus, slug="kids-winter-hoodie-green",
            defaults={
                "subcategory": sub_kids, "title": "Kids Fleece Winter Hoodie (Green)",
                "description": "Warm soft fleece hoodie for kids aged 6-8 years. Gently used.",
                "brand": "Yellow", "condition": Product.Condition.GOOD,
                "price": Decimal("280.00"), "status": Product.Status.PUBLISHED, "published_at": now,
            },
        )
        ClothingDetails.objects.get_or_create(
            product=prod_hoodie,
            defaults={
                "size": "6-8 Yrs", "color": "Green", "material": "Cotton Fleece",
                "gender": "Kids", "age_group": "Child", "fit_type": "Comfort",
            },
        )
        Inventory.objects.get_or_create(product=prod_hoodie, defaults={"available_quantity": 6})

        prod_calc, _ = Product.objects.get_or_create(
            seller=seller_campus, slug="casio-fx-991ex-used",
            defaults={
                "subcategory": sub_calc, "title": "Casio Scientific Calculator fx-991EX",
                "description": "Original fully working calculator ideal for CSE and engineering students.",
                "brand": "Casio", "condition": Product.Condition.GOOD,
                "price": Decimal("950.00"), "status": Product.Status.PUBLISHED, "published_at": now,
            },
        )
        Inventory.objects.get_or_create(product=prod_calc, defaults={"available_quantity": 3})

        prod_lamp, _ = Product.objects.get_or_create(
            seller=seller_campus, slug="rechargeable-led-study-lamp",
            defaults={
                "subcategory": sub_lamps, "title": "Rechargeable LED Study Desk Lamp",
                "description": "3-mode dimmable aluminum study lamp with USB charging.",
                "brand": "Xiaomi", "condition": Product.Condition.LIKE_NEW,
                "price": Decimal("420.00"), "status": Product.Status.PUBLISHED, "published_at": now,
            },
        )
        Inventory.objects.get_or_create(product=prod_lamp, defaults={"available_quantity": 5})

        # Pending review products for Manager approval queue
        prod_shirt, _ = Product.objects.get_or_create(
            seller=seller_books, slug="cotton-oxford-shirt-pending",
            defaults={
                "subcategory": sub_mens, "title": "Cotton Oxford Shirt (Pending Review)",
                "description": "Like-new navy blue cotton shirt awaiting manager approval.",
                "brand": "Aarong", "condition": Product.Condition.LIKE_NEW,
                "price": Decimal("350.00"), "status": Product.Status.PENDING_REVIEW,
            },
        )
        ClothingDetails.objects.get_or_create(
            product=prod_shirt,
            defaults={
                "size": "L", "color": "Navy Blue", "material": "100% Cotton",
                "gender": "Men", "age_group": "Adult", "fit_type": "Regular",
            },
        )
        Inventory.objects.get_or_create(product=prod_shirt, defaults={"available_quantity": 3})

        prod_math, _ = Product.objects.get_or_create(
            seller=seller_books, slug="discrete-math-rosen-pending",
            defaults={
                "subcategory": sub_acad, "title": "Discrete Mathematics (Rosen 8th Ed.)",
                "description": "Essential textbook for CSE students awaiting manager review.",
                "brand": "McGraw Hill", "condition": Product.Condition.GOOD,
                "price": Decimal("420.00"), "status": Product.Status.PENDING_REVIEW,
            },
        )
        BookDetails.objects.get_or_create(
            product=prod_math,
            defaults={"author": "Kenneth H. Rosen", "publisher": "McGraw Hill", "pages": 1120},
        )
        Inventory.objects.get_or_create(product=prod_math, defaults={"available_quantity": 4})

        StockMovement.objects.get_or_create(
            inventory=inv_book, movement_type=StockMovement.MovementType.RESTOCK, note="Initial demo stock",
            defaults={"quantity_delta": 12, "actor": seller_books_user},
        )
        StockMovement.objects.get_or_create(
            inventory=inv_med, movement_type=StockMovement.MovementType.RESTOCK, note="Initial pharmacy stock",
            defaults={"quantity_delta": 100, "actor": seller_pharma_user},
        )

        # 6. Commission Rates (Global 10% + Books override 8%)
        comm_rate, _ = CommissionRate.objects.get_or_create(
            category=None, rate=DEFAULT_COMMISSION_RATE,
            defaults={"effective_from": now - timedelta(days=30), "is_active": True, "created_by": admin_profile},
        )
        CommissionRate.objects.get_or_create(
            category=cat_books, rate=Decimal("8.00"),
            defaults={"effective_from": now - timedelta(days=10), "is_active": True, "created_by": admin_profile},
        )

        # 7. Courier Services
        courier, _ = CourierService.objects.get_or_create(
            slug="steadfast-bd",
            defaults={
                "name": "Steadfast Courier", "website": "https://steadfast.com.bd",
                "tracking_url_template": "https://steadfast.com.bd/t/{tracking_number}", "is_active": True,
            },
        )
        CourierService.objects.get_or_create(
            slug="pathao-parcel",
            defaults={
                "name": "Pathao Parcel", "website": "https://pathao.com/courier",
                "tracking_url_template": "https://merchant.pathao.com/tracking?id={tracking_number}", "is_active": True,
            },
        )

        # 8. Sample Delivered Order
        order, _ = Order.objects.get_or_create(
            order_number="ORD-DEMO-0001",
            defaults={
                "customer": customer_user.customer_profile,
                "subtotal": Decimal("500.00"), "shipping_total": Decimal("60.00"),
                "discount_total": Decimal("0.00"), "grand_total": Decimal("560.00"),
                "order_status": Order.OrderStatus.DELIVERED,
                "payment_status": Order.PaymentStatus.PAID,
                "shipping_address_snapshot": customer_addr.to_snapshot(),
            },
        )
        seller_order, _ = SellerOrder.objects.get_or_create(
            order=order, seller=seller_books,
            defaults={
                "subtotal": Decimal("500.00"), "shipping_charge": Decimal("60.00"),
                "commission_amount": Decimal("50.00"), "seller_earning": Decimal("450.00"),
                "status": Order.OrderStatus.DELIVERED,
            },
        )
        order_item, _ = OrderItem.objects.get_or_create(
            seller_order=seller_order, product=prod_book,
            defaults={
                "product_title": prod_book.title, "unit_price": prod_book.price,
                "quantity": 1, "subtotal": Decimal("500.00"),
                "product_snapshot": {"id": str(prod_book.id), "title": prod_book.title},
            },
        )
        OrderStatusHistory.objects.get_or_create(
            order=order, new_status=Order.OrderStatus.DELIVERED,
            defaults={"manager": manager_profile, "old_status": "SHIPPED", "note": "Delivered to Rahim."},
        )
        CommissionTransaction.objects.get_or_create(
            order_item=order_item,
            defaults={
                "seller": seller_books, "commission_rate": comm_rate,
                "rate_snapshot": Decimal("10.00"), "sale_amount": Decimal("500.00"),
                "commission_amount": Decimal("50.00"), "seller_earning": Decimal("450.00"),
                "transaction_type": "SALE", "status": CommissionTransaction.Status.SETTLED,
            },
        )
        FinancialTransaction.objects.get_or_create(
            wallet=wallet_books, reference_id=seller_order.id, transaction_type="EARNING_RELEASED",
            defaults={
                "amount": Decimal("450.00"), "balance_after": Decimal("1800.00"),
                "reference_type": "SellerOrder", "status": "COMPLETED",
            },
        )

        # Payment & Shipment
        payment, _ = Payment.objects.get_or_create(
            order=order,
            defaults={
                "payment_method": Payment.Method.BKASH, "amount": Decimal("560.00"),
                "status": Payment.Status.PAID, "paid_at": now,
            },
        )
        PaymentTransaction.objects.get_or_create(
            provider_transaction_id="BKASH-DEMO-TXN-001",
            defaults={
                "payment": payment, "transaction_type": "CAPTURE",
                "amount": Decimal("560.00"), "status": "SUCCESS",
            },
        )
        shipment, _ = Shipment.objects.get_or_create(
            courier=courier, tracking_number="STF-DEMO-10001",
            defaults={
                "seller_order": seller_order, "booked_by": manager_profile,
                "pickup_address_snapshot": seller_books_addr.to_snapshot(),
                "drop_address_snapshot": customer_addr.to_snapshot(),
                "delivery_charge": Decimal("60.00"),
                "shipment_status": Shipment.Status.DELIVERED,
                "booked_at": now - timedelta(days=2), "delivered_at": now,
            },
        )
        ShipmentTracking.objects.get_or_create(
            shipment=shipment, status="DELIVERED",
            defaults={"location": "Dhanmondi, Dhaka", "description": "Parcel received by customer.", "event_time": now},
        )

        # Review, Complaint, Notifications, AuditLog
        Review.objects.get_or_create(
            order_item=order_item,
            defaults={
                "customer": customer_user.customer_profile, "product": prod_book,
                "rating": 5, "comment": "Clean pages and fast delivery!",
            },
        )
        complaint, _ = Complaint.objects.get_or_create(
            reporter=customer_user, complaint_type="DELIVERY_DELAY",
            defaults={
                "against_user": seller_books_user, "order": order, "product": prod_book,
                "description": "Demo open complaint for manager resolution testing.",
                "status": Complaint.Status.OPEN,
            },
        )
        notif, _ = Notification.objects.get_or_create(
            user=customer_user, title="Welcome to ShareBondhon!",
            defaults={"message": "Your demo customer account is ready.", "notification_type": "SYSTEM"},
        )
        Notification.objects.get_or_create(
            user=seller_books_user, title="Order ORD-DEMO-0001 delivered",
            defaults={"message": "450 BDT earning settled to your seller wallet.", "notification_type": "WALLET"},
        )
        Notification.objects.get_or_create(
            user=manager_user, title="2 products awaiting review",
            defaults={"message": "Review pending listings in the Manager Dashboard.", "notification_type": "APPROVAL"},
        )
        AuditLog.objects.get_or_create(
            action="DEMO_SEED", target_type="SellerProfile", target_id=str(seller_books.id),
            defaults={
                "actor": manager_user,
                "old_values": {"seller_status": "PENDING"},
                "new_values": {"seller_status": "APPROVED"},
            },
        )
        AuditLog.objects.get_or_create(
            action="PRODUCT_APPROVED", target_type="Product", target_id=str(prod_seclo.id),
            defaults={
                "actor": manager_user,
                "old_values": {"status": "PENDING_REVIEW"},
                "new_values": {"status": "PUBLISHED", "expiry_verified": True},
            },
        )

        self.stdout.write(self.style.SUCCESS("Rich demo data seeded successfully!"))
        self.stdout.write(
            f"Published products: {Product.objects.filter(status=Product.Status.PUBLISHED).count()} | "
            f"Pending products: {Product.objects.filter(status=Product.Status.PENDING_REVIEW).count()} | "
            f"Sellers: {SellerProfile.objects.count()} | Categories: {Category.objects.count()} | "
            f"Couriers: {CourierService.objects.count()} | Notifications: {Notification.objects.count()}"
        )
