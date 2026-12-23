"""End-to-end pytest coverage for ShareBondhon's 18-app modular marketplace API."""

import json
import re
from datetime import timedelta
from decimal import Decimal

import pytest
from django.contrib.auth.hashers import check_password
from django.core import mail
from django.test import Client
from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APIClient

from apps.accounts.models import CustomerProfile, EmailOTP, ManagerProfile, User
from apps.accounts.otp import issue_email_otp, verify_email_otp
from apps.audit_logs.models import AuditLog
from apps.categories.models import Category, SubCategory
from apps.commissions.models import CommissionTransaction
from apps.inventory.models import Inventory
from apps.notifications.models import Notification
from apps.orders.models import Order, SellerOrder
from apps.products.models import Product
from apps.sellers.models import SellerProfile
from apps.wallets.models import SellerWallet

PASSWORD = "Longer-Unique_Pass-94!"
NEW_PASSWORD = "Another-Unique_Pass-173!"


@pytest.fixture(autouse=True)
def use_locmem_email_backend(settings):
    if hasattr(mail, "mailers"):
        settings.MAILERS = {
            "default": {"BACKEND": "django.core.mail.backends.locmem.EmailBackend"}
        }
    else:
        settings.EMAIL_BACKEND = "django.core.mail.backends.locmem.EmailBackend"
    mail.outbox = []


def extract_otp(message):
    match = re.search(r"\b(\d{6})\b", message.body)
    assert match
    return match.group(1)


def make_customer(email="buyer@example.com", name="Buyer One", verified=True):
    user = User.objects.create_user(email=email, password=PASSWORD, is_verified=verified)
    CustomerProfile.objects.create(user=user, full_name=name, phone="01711000000")
    return user


def make_manager(email="manager@example.com", code="MGR-001"):
    user = User.objects.create_user(email=email, password=PASSWORD, is_verified=True)
    ManagerProfile.objects.create(user=user, employee_code=code, designation="Operations Manager")
    return user


def make_approved_seller(email, shop_name, manager_user):
    user = make_customer(email=email, name=shop_name)
    seller = SellerProfile.objects.create(
        user=user,
        shop_name=shop_name,
        shop_slug=shop_name.lower().replace(" ", "-"),
        business_type=SellerProfile.BusinessType.SHOP,
        seller_status=SellerProfile.Status.APPROVED,
        approved_at=timezone.now(),
        approved_by=manager_user.manager_profile,
    )
    SellerWallet.objects.get_or_create(seller=seller)
    return user, seller


@pytest.mark.django_db
def test_health_and_openapi_schema_cover_all_v1_modules():
    client = APIClient()
    health = client.get("/api/health/")
    assert health.status_code == 200
    assert health.data["status"] == "ok"

    schema_resp = client.get(
        "/api/schema/?format=json",
        HTTP_ACCEPT="application/vnd.oai.openapi+json",
    )
    assert schema_resp.status_code == 200
    schema = json.loads(schema_resp.content)
    paths = schema["paths"]
    for prefix in [
        "/api/v1/accounts/login/",
        "/api/v1/addresses/",
        "/api/v1/sellers/apply/",
        "/api/v1/categories/",
        "/api/v1/products/",
        "/api/v1/inventory/",
        "/api/v1/cart/",
        "/api/v1/wishlist/",
        "/api/v1/orders/checkout/",
        "/api/v1/payments/initiate/",
        "/api/v1/shipping/couriers/",
        "/api/v1/commissions/",
        "/api/v1/wallets/my-wallet/",
        "/api/v1/reviews/",
        "/api/v1/complaints/",
        "/api/v1/notifications/",
        "/api/v1/audit-logs/",
        "/api/v1/dashboard/",
    ]:
        assert prefix in paths, f"Missing OpenAPI path: {prefix}"


@pytest.mark.django_db
def test_customer_registration_otp_and_jwt_login_flow():
    client = APIClient()
    reg = client.post(
        "/api/v1/accounts/register/customer/",
        {
            "email": "newbuyer@example.com",
            "full_name": "New Buyer",
            "phone": "01712345678",
            "tc_accepted": True,
            "password": PASSWORD,
            "password_confirm": PASSWORD,
        },
        format="json",
    )
    assert reg.status_code == 201
    user = User.objects.get(email="newbuyer@example.com")
    assert not user.is_verified
    otp = EmailOTP.objects.get(user=user, purpose=EmailOTP.Purpose.REGISTER)
    code = extract_otp(mail.outbox[0])
    assert otp.code_hash != code
    assert check_password(code, otp.code_hash)

    # Unverified user cannot log in
    blocked_login = client.post(
        "/api/v1/accounts/login/",
        {"email": user.email, "password": PASSWORD},
        format="json",
    )
    assert blocked_login.status_code == 403

    # Verify OTP -> receives JWT with CUSTOMER role
    verify = client.post(
        "/api/v1/accounts/email/verify/",
        {"email": user.email, "otp": code},
        format="json",
    )
    assert verify.status_code == 200
    assert "CUSTOMER" in verify.data["roles"]
    assert verify.data["access"]
    assert verify.data["refresh"]

    # Refresh rotates token and logout blacklists it
    refreshed = client.post(
        "/api/v1/accounts/token/refresh/",
        {"refresh": verify.data["refresh"]},
        format="json",
    )
    assert refreshed.status_code == 200
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {refreshed.data['access']}")
    logout = client.post(
        "/api/v1/accounts/logout/",
        {"refresh": refreshed.data["refresh"]},
        format="json",
    )
    assert logout.status_code == 200


@pytest.mark.django_db
def test_otp_expiry_and_attempt_limits():
    user = make_customer("otpsec@example.com", verified=False)
    otp = issue_email_otp(user, EmailOTP.Purpose.REGISTER)
    code = extract_otp(mail.outbox[-1])
    wrong = "000000" if code != "000000" else "000001"
    for _ in range(5):
        assert not verify_email_otp(user, EmailOTP.Purpose.REGISTER, wrong)
    otp.refresh_from_db()
    assert otp.is_used
    assert not verify_email_otp(user, EmailOTP.Purpose.REGISTER, code)

    otp2 = issue_email_otp(user, EmailOTP.Purpose.REGISTER)
    otp2.expires_at = timezone.now() - timedelta(seconds=1)
    otp2.save(update_fields=["expires_at"])
    assert not verify_email_otp(user, EmailOTP.Purpose.REGISTER, extract_otp(mail.outbox[-1]))


@pytest.mark.django_db
def test_single_user_can_be_both_customer_and_seller_and_manager_approval_audits():
    user = make_customer("dual@example.com", name="Dual Role User")
    manager = make_manager("mgr@example.com")

    # Manager cannot log into Django admin
    admin_login = Client().post(
        reverse("admin:login"),
        {"username": manager.email, "password": PASSWORD},
    )
    assert admin_login.status_code == 200
    assert not manager.is_staff
    assert b"Only active administrator accounts" in admin_login.content

    # Customer applies to become seller on the SAME account
    client = APIClient()
    client.force_authenticate(user=user)
    apply_resp = client.post(
        "/api/v1/sellers/apply/",
        {
            "shop_name": "Bondhon Books",
            "shop_description": "Affordable academic books",
            "business_type": "SHOP",
        },
        format="json",
    )
    assert apply_resp.status_code == 201
    seller_id = apply_resp.data["id"]

    # Check roles via /me/
    user.refresh_from_db()
    me = client.get("/api/v1/accounts/me/")
    assert set(me.data["roles"]) == {"CUSTOMER", "SELLER"}
    assert me.data["seller_status"] == "PENDING"

    # Customer cannot access manager approval endpoint
    assert client.patch(f"/api/v1/sellers/manage/{seller_id}/approve/", {}).status_code == 403

    # Manager approves seller -> wallet provisioned + audit log + notification + email
    mgr_client = APIClient()
    mgr_client.force_authenticate(user=manager)
    approve = mgr_client.patch(f"/api/v1/sellers/manage/{seller_id}/approve/", {}, format="json")
    assert approve.status_code == 200
    assert approve.data["seller_status"] == "APPROVED"
    assert SellerWallet.objects.filter(seller_id=seller_id).exists()
    assert AuditLog.objects.filter(action="SELLER_APPROVED", target_id=seller_id).exists()
    assert Notification.objects.filter(user=user, notification_type="SELLER_STATUS").exists()
    assert len(mail.outbox) == 1


@pytest.mark.django_db
def test_medicine_expiry_safety_compliance_and_product_approval():
    manager = make_manager()
    seller_user, _ = make_approved_seller("pharmacy@example.com", "Safe Pharmacy", manager)
    cat = Category.objects.create(name="Medicine", slug="medicine")
    sub = SubCategory.objects.create(category=cat, name="Tablets", slug="tablets")

    s_client = APIClient()
    s_client.force_authenticate(user=seller_user)

    # Expired medicine must be rejected at creation
    expired = s_client.post(
        "/api/v1/products/",
        {
            "subcategory": str(sub.id),
            "title": "Expired Med",
            "description": "Should fail",
            "condition": "NEW",
            "price": "50.00",
            "initial_stock": 10,
            "medicine_details": {
                "generic_name": "Paracetamol",
                "manufacturer": "Square",
                "batch_number": "B-001",
                "expiry_date": str((timezone.localdate() - timedelta(days=1))),
            },
        },
        format="json",
    )
    assert expired.status_code == 400

    # Valid medicine creates DRAFT, submits, manager approves -> PUBLISHED
    valid = s_client.post(
        "/api/v1/products/",
        {
            "subcategory": str(sub.id),
            "title": "Napa 500mg",
            "description": "Valid fever tablet",
            "condition": "NEW",
            "price": "20.00",
            "initial_stock": 50,
            "medicine_details": {
                "generic_name": "Paracetamol",
                "manufacturer": "Beximco",
                "batch_number": "B-2027",
                "expiry_date": str((timezone.localdate() + timedelta(days=365))),
            },
        },
        format="json",
    )
    assert valid.status_code == 201
    prod_id = valid.data["id"]
    assert valid.data["status"] == "DRAFT"

    assert s_client.post(f"/api/v1/products/{prod_id}/submit/").status_code == 200

    m_client = APIClient()
    m_client.force_authenticate(user=manager)
    approved = m_client.patch(f"/api/v1/products/{prod_id}/approve/", {}, format="json")
    assert approved.status_code == 200
    assert approved.data["status"] == "PUBLISHED"

    # Public can now see it
    public_list = APIClient().get("/api/v1/products/")
    assert public_list.status_code == 200
    assert public_list.data["count"] == 1


@pytest.mark.django_db
def test_multi_vendor_checkout_commission_wallet_and_cancel_releases_stock():
    manager = make_manager()
    _, seller_a = make_approved_seller("sa@example.com", "Book Hub", manager)
    _, seller_b = make_approved_seller("sb@example.com", "Cloth Corner", manager)
    customer = make_customer("shopper@example.com", name="Shopper")

    books = Category.objects.create(name="Books", slug="books")
    acad = SubCategory.objects.create(category=books, name="Academic", slug="academic")
    clothes = Category.objects.create(name="Clothes", slug="clothes")
    mens = SubCategory.objects.create(category=clothes, name="Mens", slug="mens")

    p1 = Product.objects.create(
        seller=seller_a,
        subcategory=acad,
        title="Algorithms Book",
        slug="algorithms-book",
        description="Classic textbook",
        condition="GOOD",
        price=Decimal("500.00"),
        status=Product.Status.PUBLISHED,
    )
    inv1 = Inventory.objects.create(product=p1, available_quantity=10)

    p2 = Product.objects.create(
        seller=seller_b,
        subcategory=mens,
        title="Cotton Shirt",
        slug="cotton-shirt",
        description="Clean shirt",
        condition="LIKE_NEW",
        price=Decimal("300.00"),
        status=Product.Status.PUBLISHED,
    )
    inv2 = Inventory.objects.create(product=p2, available_quantity=5)

    c_client = APIClient()
    c_client.force_authenticate(user=customer)

    # Create shipping address
    addr = c_client.post(
        "/api/v1/addresses/",
        {
            "full_name": "Shopper",
            "phone": "01711999999",
            "district": "Dhaka",
            "street_address": "House 12, Road 5, Dhanmondi",
        },
        format="json",
    )
    assert addr.status_code == 201
    addr_id = addr.data["id"]

    # Add items from two different sellers to one cart
    assert c_client.post("/api/v1/cart/items/", {"product": str(p1.id), "quantity": 2}, format="json").status_code == 201
    assert c_client.post("/api/v1/cart/items/", {"product": str(p2.id), "quantity": 1}, format="json").status_code == 201

    # Checkout -> 1 Order, 2 SellerOrders, 10% commission, pending wallet credit
    checkout = c_client.post(
        "/api/v1/orders/checkout/",
        {"address_id": addr_id, "shipping_per_seller": "60.00"},
        format="json",
    )
    assert checkout.status_code == 201
    order_id = checkout.data["id"]
    assert Decimal(checkout.data["subtotal"]) == Decimal("1300.00")
    assert Decimal(checkout.data["shipping_total"]) == Decimal("120.00")
    assert Decimal(checkout.data["grand_total"]) == Decimal("1420.00")
    assert len(checkout.data["seller_orders"]) == 2

    order = Order.objects.get(pk=order_id)
    so_a = SellerOrder.objects.get(order=order, seller=seller_a)
    so_b = SellerOrder.objects.get(order=order, seller=seller_b)
    assert so_a.commission_amount == Decimal("100.00")  # 10% of 1000
    assert so_a.seller_earning == Decimal("900.00")
    assert so_b.commission_amount == Decimal("30.00")   # 10% of 300
    assert so_b.seller_earning == Decimal("270.00")
    assert CommissionTransaction.objects.count() == 2

    wallet_a = SellerWallet.objects.get(seller=seller_a)
    assert wallet_a.pending_balance == Decimal("900.00")

    inv1.refresh_from_db()
    inv2.refresh_from_db()
    assert inv1.available_quantity == 8
    assert inv1.reserved_quantity == 2
    assert inv2.available_quantity == 4
    assert inv2.reserved_quantity == 1

    # Cancel order -> releases stock back to available
    cancel = c_client.post(f"/api/v1/orders/{order_id}/cancel/", {"reason": "Changed mind"}, format="json")
    assert cancel.status_code == 200
    assert cancel.data["order_status"] == "CANCELLED"
    inv1.refresh_from_db()
    inv2.refresh_from_db()
    assert inv1.available_quantity == 10
    assert inv1.reserved_quantity == 0
    assert inv2.available_quantity == 5
    assert inv2.reserved_quantity == 0

    # Dashboard aggregates properly for manager
    m_client = APIClient()
    m_client.force_authenticate(user=manager)
    dash = m_client.get("/api/v1/dashboard/")
    assert dash.status_code == 200
    assert dash.data["total_orders"] == 1
    assert Decimal(str(dash.data["platform_commission"])) == Decimal("130.00")

    # Audit logs denied to customer, allowed to manager
    assert c_client.get("/api/v1/audit-logs/").status_code == 403
    assert m_client.get("/api/v1/audit-logs/").status_code == 200


@pytest.mark.django_db
def test_password_reset_flow_and_enumeration_safety():
    user = make_customer("reset@example.com")
    client = APIClient()
    known = client.post("/api/v1/accounts/password/reset/", {"email": user.email}, format="json")
    missing = client.post("/api/v1/accounts/password/reset/", {"email": "nope@example.com"}, format="json")
    assert known.status_code == missing.status_code == 200
    assert known.data == missing.data

    code = extract_otp(mail.outbox[-1])
    verify = client.post(
        "/api/v1/accounts/password/reset/verify-otp/",
        {"email": user.email, "otp": code},
        format="json",
    )
    assert verify.status_code == 200
    confirm = client.post(
        "/api/v1/accounts/password/reset/confirm/",
        {
            "email": user.email,
            "reset_token": verify.data["reset_token"],
            "password": NEW_PASSWORD,
            "password_confirm": NEW_PASSWORD,
        },
        format="json",
    )
    assert confirm.status_code == 200
    user.refresh_from_db()
    assert user.check_password(NEW_PASSWORD)
