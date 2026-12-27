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
    from apps.addresses.models import Address

    user = make_customer(email=email, name=shop_name)
    pickup = Address.objects.create(
        user=user,
        full_name=shop_name,
        phone="01711000001",
        division="Dhaka",
        district="Dhaka",
        area="Mirpur",
        street_address="Shop 12, Main Road",
        address_type=Address.AddressType.PICKUP,
    )
    seller = SellerProfile.objects.create(
        user=user,
        shop_name=shop_name,
        shop_slug=shop_name.lower().replace(" ", "-"),
        business_type=SellerProfile.BusinessType.SHOP,
        business_address=pickup,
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

    # Dashboard excludes cancelled orders and reverses wallet pending + commission
    wallet_a.refresh_from_db()
    assert wallet_a.pending_balance == Decimal("0.00")
    assert wallet_a.available_balance == Decimal("0.00")
    assert CommissionTransaction.objects.filter(status=CommissionTransaction.Status.REVERSED).count() == 2

    m_client = APIClient()
    m_client.force_authenticate(user=manager)
    dash = m_client.get("/api/v1/dashboard/")
    assert dash.status_code == 200
    assert dash.data["total_orders"] == 1
    assert Decimal(str(dash.data["platform_commission"])) == Decimal("0.00")

    comm_rep = m_client.get("/api/v1/commissions/reports/")
    assert comm_rep.status_code == 200
    assert Decimal(str(comm_rep.data["reversed_commission"])) == Decimal("130.00")

    # Audit logs denied to customer, allowed to manager
    assert c_client.get("/api/v1/audit-logs/").status_code == 403
    assert m_client.get("/api/v1/audit-logs/").status_code == 200


@pytest.mark.django_db
def test_delivery_settlement_and_manager_payout_reject_refund():
    manager = make_manager("finmgr@example.com", code="MGR-FIN")
    seller_user, seller = make_approved_seller("finseller@example.com", "Fin Books", manager)
    customer = make_customer("finbuyer@example.com", name="Fin Buyer")
    cat = Category.objects.create(name="FinCat", slug="fincat")
    sub = SubCategory.objects.create(category=cat, name="FinSub", slug="finsub")
    prod = Product.objects.create(
        seller=seller,
        subcategory=sub,
        title="Accounting 101",
        slug="accounting-101",
        description="Clean book",
        condition="GOOD",
        price=Decimal("1000.00"),
        status=Product.Status.PUBLISHED,
    )
    Inventory.objects.create(product=prod, available_quantity=5)

    c_client = APIClient()
    c_client.force_authenticate(user=customer)
    addr = c_client.post(
        "/api/v1/addresses/",
        {"full_name": "Fin Buyer", "phone": "01711222333", "district": "Dhaka", "street_address": "Road 1"},
        format="json",
    )
    c_client.post("/api/v1/cart/items/", {"product": str(prod.id), "quantity": 1}, format="json")
    order_res = c_client.post(
        "/api/v1/orders/checkout/",
        {"address_id": addr.data["id"], "shipping_zone": "INSIDE_DHAKA"},
        format="json",
    )
    assert order_res.status_code == 201
    so = SellerOrder.objects.get(order_id=order_res.data["id"])

    # Buyer confirms Cash on Delivery so shipping is unlocked
    assert c_client.post(
        "/api/v1/payments/initiate/",
        {"order": order_res.data["id"], "payment_method": "COD"},
        format="json",
    ).status_code == 201

    wallet = SellerWallet.objects.get(seller=seller)
    assert wallet.pending_balance == Decimal("900.00")
    assert wallet.available_balance == Decimal("0.00")

    # Manager marks delivered -> settles commission and moves pending -> available
    m_client = APIClient()
    m_client.force_authenticate(user=manager)
    deliv = m_client.patch(
        f"/api/v1/shipping/fulfillments/{so.id}/status/",
        {"status": "DELIVERED", "courier_name": "Steadfast", "tracking_number": "STF-FIN-1"},
        format="json",
    )
    assert deliv.status_code == 200
    wallet.refresh_from_db()
    assert wallet.pending_balance == Decimal("0.00")
    assert wallet.available_balance == Decimal("900.00")
    assert CommissionTransaction.objects.get(seller=seller).status == CommissionTransaction.Status.SETTLED

    # Seller requests payout via email OTP -> rejected -> refunded back to available balance
    s_client = APIClient()
    s_client.force_authenticate(user=seller_user)
    assert s_client.post(
        "/api/v1/wallets/payout-request/send-otp/",
        {"amount": "400.00", "payment_method": "BKASH", "account_reference": "01711000001"},
        format="json",
    ).status_code == 200
    assert mail.outbox[-1].to == [seller_user.email]
    p1 = s_client.post(
        "/api/v1/wallets/payout-request/",
        {
            "amount": "400.00",
            "payment_method": "BKASH",
            "account_reference": "01711000001",
            "otp_code": extract_otp(mail.outbox[-1]),
        },
        format="json",
    )
    assert p1.status_code == 201
    wallet.refresh_from_db()
    assert wallet.available_balance == Decimal("500.00")

    rej = m_client.patch(f"/api/v1/wallets/manage/payouts/{p1.data['id']}/", {"action": "REJECT"}, format="json")
    assert rej.status_code == 200
    wallet.refresh_from_db()
    assert wallet.available_balance == Decimal("900.00")

    # Second payout via fresh email OTP approved and marked PAID
    assert s_client.post(
        "/api/v1/wallets/payout-request/send-otp/",
        {"amount": "300.00", "payment_method": "NAGAD", "account_reference": "01711000001"},
        format="json",
    ).status_code == 200
    p2 = s_client.post(
        "/api/v1/wallets/payout-request/",
        {
            "amount": "300.00",
            "payment_method": "NAGAD",
            "account_reference": "01711000001",
            "otp_code": extract_otp(mail.outbox[-1]),
        },
        format="json",
    )
    assert p2.status_code == 201
    assert m_client.patch(f"/api/v1/wallets/manage/payouts/{p2.data['id']}/", {"action": "APPROVE"}, format="json").status_code == 200
    assert m_client.patch(f"/api/v1/wallets/manage/payouts/{p2.data['id']}/", {"action": "PAID"}, format="json").status_code == 200

    wallet.refresh_from_db()
    assert wallet.available_balance == Decimal("600.00")
    dash = m_client.get("/api/v1/dashboard/")
    assert Decimal(str(dash.data["settled_commission"])) == Decimal("100.00")
    assert Decimal(str(dash.data["total_payouts_paid"])) == Decimal("300.00")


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


@pytest.mark.django_db
def test_seller_registration_similar_password_returns_400_json_not_500():
    client = APIClient()
    resp = client.post(
        "/api/v1/accounts/register/seller/",
        {
            "email": "rahman@example.com",
            "username": "rahmanshop",
            "full_name": "Rahman Seller",
            "phone": "01711110000",
            "tc_accepted": True,
            "password": "rahmanshop123",
            "password_confirm": "rahmanshop123",
            "shop_name": "Rahman Books",
            "business_type": "SHOP",
        },
        format="json",
    )
    assert resp.status_code == 400
    assert "password" in resp.data


@pytest.mark.django_db
def test_manager_can_send_remarks_and_warnings_to_approved_seller_with_counts():
    manager = make_manager("mod@example.com", code="MGR-MOD")
    seller_user, seller = make_approved_seller("warned@example.com", "Warned Shop", manager)

    m_client = APIClient()
    m_client.force_authenticate(user=manager)

    w1 = m_client.post(
        f"/api/v1/sellers/manage/{seller.id}/warn/",
        {"warning_type": "WARNING", "message": "Upload missing trade license."},
        format="json",
    )
    r1 = m_client.post(
        f"/api/v1/sellers/manage/{seller.id}/warn/",
        {"warning_type": "REMARK", "message": "Please complete your shop profile."},
        format="json",
    )
    w2 = m_client.post(
        f"/api/v1/sellers/manage/{seller.id}/warn/",
        {"warning_type": "WARNING", "message": "Second warning: delayed dispatch."},
        format="json",
    )
    assert w1.status_code == r1.status_code == w2.status_code == 201
    assert w1.data["total_warnings"] == 1
    assert r1.data["total_warnings"] == 1
    assert w2.data["total_warnings"] == 2

    hist = m_client.get(f"/api/v1/sellers/manage/{seller.id}/warnings/")
    assert hist.status_code == 200
    assert hist.data["total_warnings"] == 2
    assert hist.data["total_remarks"] == 1
    assert len(hist.data["results"]) == 3

    # Seller remains APPROVED and can view own warnings
    seller.refresh_from_db()
    assert seller.seller_status == SellerProfile.Status.APPROVED
    s_client = APIClient()
    s_client.force_authenticate(user=seller_user)
    own = s_client.get("/api/v1/sellers/warnings/")
    assert own.status_code == 200
    assert own.data["count"] == 3

    # Audit log & notifications recorded
    assert AuditLog.objects.filter(action="SELLER_WARNING", target_id=str(seller.id)).count() == 2
    assert Notification.objects.filter(user=seller_user, notification_type="SELLER_WARNING").count() == 2
    assert len(mail.outbox) == 3


@pytest.mark.django_db
def test_multi_angle_image_upload_size_check_and_selective_manager_approval():
    from django.core.files.uploadedfile import SimpleUploadedFile

    # Minimal valid PNG header bytes
    valid_png_bytes = (
        b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR\x00\x00\x00\x01\x00\x00\x00\x01"
        b"\x08\x02\x00\x00\x00\x90wS\xde\x00\x00\x00\x0cIDATx\x9cc```\x00\x00"
        b"\x00\x04\x00\x01\xf6\x178U\x00\x00\x00\x00IEND\xaeB`\x82"
    )

    manager = make_manager("imgmgr@example.com", code="MGR-IMG")
    seller_user, _ = make_approved_seller("imgseller@example.com", "Photo Books", manager)
    cat = Category.objects.create(name="BooksImg", slug="books-img")
    sub = SubCategory.objects.create(category=cat, name="Tech", slug="tech")

    s_client = APIClient()
    s_client.force_authenticate(user=seller_user)
    created = s_client.post(
        "/api/v1/products/",
        {
            "subcategory": str(sub.id),
            "title": "Clean Architecture Book",
            "description": "4 angle photos uploaded",
            "condition": "GOOD",
            "price": "550.00",
            "initial_stock": 3,
        },
        format="json",
    )
    assert created.status_code == 201
    prod_id = created.data["id"]

    # Spoofed non-image must fail with 400
    bad_file = SimpleUploadedFile("fake.jpg", b"not-an-image", content_type="image/jpeg")
    assert s_client.post(
        f"/api/v1/products/{prod_id}/images/",
        {"image_file": bad_file, "angle_type": "FRONT"},
        format="multipart",
    ).status_code == 400

    # Oversized > 4MB file must fail with 400
    big_file = SimpleUploadedFile(
        "huge.png",
        valid_png_bytes + b"0" * (4 * 1024 * 1024 + 10),
        content_type="image/png",
    )
    assert s_client.post(
        f"/api/v1/products/{prod_id}/images/",
        {"image_file": big_file, "angle_type": "FRONT"},
        format="multipart",
    ).status_code == 400

    # Upload 4 valid directional images
    img_ids = []
    for angle in ("FRONT", "BACK", "SIDE", "DETAIL"):
        f = SimpleUploadedFile(f"{angle.lower()}.png", valid_png_bytes, content_type="image/png")
        r = s_client.post(
            f"/api/v1/products/{prod_id}/images/",
            {"image_file": f, "angle_type": angle},
            format="multipart",
        )
        assert r.status_code == 201
        img_ids.append(r.data["id"])

    # Submit for review
    assert s_client.post(f"/api/v1/products/{prod_id}/submit/").status_code == 200

    # Manager approves ONLY the first 2 images (FRONT & BACK)
    m_client = APIClient()
    m_client.force_authenticate(user=manager)
    approved = m_client.patch(
        f"/api/v1/products/{prod_id}/approve/",
        {"remarks": "Showing front and back only.", "approved_image_ids": img_ids[:2]},
        format="json",
    )
    assert approved.status_code == 200
    assert approved.data["status"] == "PUBLISHED"

    # Public storefront sees ONLY the 2 manager-approved images!
    pub = APIClient().get(f"/api/v1/products/{prod_id}/")
    assert pub.status_code == 200
    assert len(pub.data["images"]) == 2
    assert {i["id"] for i in pub.data["images"]} == set(img_ids[:2])

    # Seller my-products still sees all 4 uploaded images
    mine = s_client.get("/api/v1/products/my-products/")
    assert mine.status_code == 200
    assert len(mine.data["results"][0]["images"]) == 4


@pytest.mark.django_db
def test_bank_payout_details_seller_update_and_lock_on_approval():
    from django.core.files.uploadedfile import SimpleUploadedFile

    manager = make_manager("bankmgr@example.com", code="MGR-BANK")
    seller_user, seller = make_approved_seller("bankseller@example.com", "Bank Shop", manager)
    wallet = SellerWallet.objects.get(seller=seller)
    wallet.available_balance = Decimal("2000.00")
    wallet.save(update_fields=["available_balance"])

    s_client = APIClient()
    s_client.force_authenticate(user=seller_user)

    # Create BANK payout with structured details, email OTP, and supporting PDF proof
    assert s_client.post(
        "/api/v1/wallets/payout-request/send-otp/",
        {"amount": "500.00", "payment_method": "BANK", "account_reference": "Dutch-Bangla Bank · 1101510000111"},
        format="json",
    ).status_code == 200
    assert mail.outbox[-1].to == [seller_user.email]
    pdf = SimpleUploadedFile("cheque.pdf", b"%PDF-1.4\n%fake\n", content_type="application/pdf")
    created = s_client.post(
        "/api/v1/wallets/payout-request/",
        {
            "amount": "500.00",
            "payment_method": "BANK",
            "otp_code": extract_otp(mail.outbox[-1]),
            "payment_details": json.dumps(
                {
                    "bank_name": "Dutch-Bangla Bank",
                    "branch_name": "Mirpur-10",
                    "account_holder_name": "Bank Shop Owner",
                    "account_number": "1101510000111",
                    "routing_number": "090261234",
                }
            ),
            "supporting_document": pdf,
        },
        format="multipart",
    )
    assert created.status_code == 201
    po_id = created.data["id"]
    assert created.data["payment_details"]["bank_name"] == "Dutch-Bangla Bank"
    assert created.data["supporting_document_url"] is not None
    wallet.refresh_from_db()
    assert wallet.available_balance == Decimal("1500.00")

    # Seller updates amount (500 -> 800) and branch while PENDING without losing existing doc or bank fields
    updated = s_client.patch(
        f"/api/v1/wallets/payouts/{po_id}/",
        {
            "amount": "800.00",
            "payment_details": json.dumps({"branch_name": "Uttara Sector 10"}),
        },
        format="json",
    )
    assert updated.status_code == 200
    assert Decimal(updated.data["amount"]) == Decimal("800.00")
    assert updated.data["payment_details"]["bank_name"] == "Dutch-Bangla Bank"
    assert updated.data["payment_details"]["branch_name"] == "Uttara Sector 10"
    assert updated.data["supporting_document_url"] is not None
    wallet.refresh_from_db()
    assert wallet.available_balance == Decimal("1200.00")

    # Manager approves -> seller can NO LONGER edit
    m_client = APIClient()
    m_client.force_authenticate(user=manager)
    app = m_client.patch(
        f"/api/v1/wallets/manage/payouts/{po_id}/",
        {"action": "APPROVE", "manager_note": "Bank info verified."},
        format="json",
    )
    assert app.status_code == 200
    assert app.data["status"] == "APPROVED"

    locked = s_client.patch(
        f"/api/v1/wallets/payouts/{po_id}/",
        {"amount": "900.00"},
        format="json",
    )
    assert locked.status_code == 400

    # Manager marks PAID with transfer reference and note
    paid = m_client.patch(
        f"/api/v1/wallets/manage/payouts/{po_id}/",
        {"action": "PAID", "transfer_reference": "BEFTN-2026-991", "manager_note": "Transferred cleanly."},
        format="json",
    )
    assert paid.status_code == 200
    assert paid.data["status"] == "PAID"
    assert paid.data["transfer_reference"] == "BEFTN-2026-991"
    assert paid.data["manager_note"] == "Transferred cleanly."


@pytest.mark.django_db
def test_payout_requires_email_otp_and_saved_methods_max_two():
    manager = make_manager("otpmgr@example.com", code="MGR-OTP")
    seller_user, seller = make_approved_seller("otpseller@example.com", "OTP Shop", manager)
    wallet = SellerWallet.objects.get(seller=seller)
    wallet.available_balance = Decimal("1000.00")
    wallet.save(update_fields=["available_balance"])

    s_client = APIClient()
    s_client.force_authenticate(user=seller_user)

    # Missing OTP must be rejected without touching wallet balance
    no_otp = s_client.post(
        "/api/v1/wallets/payout-request/",
        {"amount": "200.00", "payment_method": "BKASH", "account_reference": "01711111111"},
        format="json",
    )
    assert no_otp.status_code == 400
    wallet.refresh_from_db()
    assert wallet.available_balance == Decimal("1000.00")

    # Wrong OTP must also be rejected
    assert s_client.post(
        "/api/v1/wallets/payout-request/send-otp/",
        {"amount": "200.00", "payment_method": "BKASH", "account_reference": "01711111111"},
        format="json",
    ).status_code == 200
    assert mail.outbox[-1].to == [seller_user.email]
    valid_otp = extract_otp(mail.outbox[-1])
    bad_otp = "000000" if valid_otp != "000000" else "999999"
    assert s_client.post(
        "/api/v1/wallets/payout-request/",
        {
            "amount": "200.00",
            "payment_method": "BKASH",
            "account_reference": "01711111111",
            "otp_code": bad_otp,
        },
        format="json",
    ).status_code == 400
    wallet.refresh_from_db()
    assert wallet.available_balance == Decimal("1000.00")

    # Save first payment method via withdraw checkbox
    ok = s_client.post(
        "/api/v1/wallets/payout-request/",
        {
            "amount": "200.00",
            "payment_method": "BKASH",
            "account_reference": "01711111111",
            "payment_details": {"mobile_number": "01711111111", "account_type": "Personal"},
            "otp_code": valid_otp,
            "save_payment_method": "true",
            "payment_method_label": "Primary bKash",
        },
        format="json",
    )
    assert ok.status_code == 201
    wallet.refresh_from_db()
    assert wallet.available_balance == Decimal("800.00")

    # Save 2nd payment method directly -> allowed
    m2 = s_client.post(
        "/api/v1/wallets/payment-methods/",
        {
            "label": "Secondary Nagad",
            "payment_method": "NAGAD",
            "payment_details": {"mobile_number": "01822222222", "account_type": "Personal"},
        },
        format="json",
    )
    assert m2.status_code == 201

    # 3rd saved payment method -> strictly rejected (max 2)
    m3 = s_client.post(
        "/api/v1/wallets/payment-methods/",
        {
            "label": "Third Bank",
            "payment_method": "BANK",
            "payment_details": {"bank_name": "BRAC", "account_number": "123456"},
        },
        format="json",
    )
    assert m3.status_code == 400

    # Delete one -> saving a new one works again
    assert s_client.delete(f"/api/v1/wallets/payment-methods/{m2.data['id']}/").status_code == 200
    m3_retry = s_client.post(
        "/api/v1/wallets/payment-methods/",
        {
            "label": "Third Bank",
            "payment_method": "BANK",
            "payment_details": {"bank_name": "BRAC", "account_number": "123456"},
        },
        format="json",
    )
    assert m3_retry.status_code == 201
    assert s_client.get("/api/v1/wallets/payment-methods/").data["count"] == 2


@pytest.mark.django_db
def test_cod_shipping_commission_and_full_refund_balance():
    from apps.payments.models import Payment

    manager = make_manager("codmgr@example.com", code="MGR-COD")
    _, seller = make_approved_seller("codseller@example.com", "COD Shop", manager)
    customer = make_customer("codbuyer@example.com", name="COD Buyer")
    cat = Category.objects.create(name="CodCat", slug="codcat")
    sub = SubCategory.objects.create(category=cat, name="CodSub", slug="codsub")
    prod = Product.objects.create(
        seller=seller,
        subcategory=sub,
        title="COD Textbook",
        slug="cod-textbook",
        description="Good book",
        condition="GOOD",
        price=Decimal("500.00"),
        status=Product.Status.PUBLISHED,
    )
    Inventory.objects.create(product=prod, available_quantity=5)

    c_client = APIClient()
    c_client.force_authenticate(user=customer)
    addr = c_client.post(
        "/api/v1/addresses/",
        {"full_name": "COD Buyer", "phone": "01711000222", "district": "Dhaka", "street_address": "Road 2"},
        format="json",
    )
    c_client.post("/api/v1/cart/items/", {"product": str(prod.id), "quantity": 1}, format="json")
    ord_res = c_client.post(
        "/api/v1/orders/checkout/",
        {"address_id": addr.data["id"], "shipping_zone": "INSIDE_DHAKA"},
        format="json",
    )
    assert ord_res.status_code == 201
    order_id = ord_res.data["id"]
    so = SellerOrder.objects.get(order_id=order_id)

    # Confirm COD twice -> must NOT duplicate Payment rows
    p_cod = c_client.post("/api/v1/payments/initiate/", {"order": order_id, "payment_method": "COD"}, format="json")
    p_cod_2 = c_client.post("/api/v1/payments/initiate/", {"order": order_id, "payment_method": "COD"}, format="json")
    assert p_cod.status_code == 201 and p_cod_2.status_code == 201
    assert Payment.objects.filter(order_id=order_id).count() == 1

    m_client = APIClient()
    m_client.force_authenticate(user=manager)

    # Before delivery: COD commission is PENDING, NOT in earned platform_commission KPI
    dash_before = m_client.get("/api/v1/dashboard/")
    assert Decimal(str(dash_before.data["platform_commission"])) == Decimal("0.00")
    assert Decimal(str(dash_before.data["pending_commission"])) == Decimal("50.00")

    # Shipping desk unlocks COD cleanly
    fulf = m_client.get("/api/v1/shipping/fulfillments/").data["results"][0]
    assert fulf["is_cod"] is True
    assert fulf["can_ship"] is True

    # Mark SHIPPED -> allowed; then DELIVERED -> auto-marks COD PAID, settles commission & seller wallet
    assert m_client.patch(
        f"/api/v1/shipping/fulfillments/{so.id}/status/",
        {"status": "SHIPPED", "courier_name": "Steadfast", "tracking_number": "COD-TRK-1"},
        format="json",
    ).status_code == 200
    assert m_client.patch(
        f"/api/v1/shipping/fulfillments/{so.id}/status/",
        {"status": "DELIVERED", "courier_name": "Steadfast", "tracking_number": "COD-TRK-1"},
        format="json",
    ).status_code == 200

    pay_obj = Payment.objects.get(pk=p_cod.data["id"])
    assert pay_obj.status == Payment.Status.PAID
    wallet = SellerWallet.objects.get(seller=seller)
    assert wallet.pending_balance == Decimal("0.00")
    assert wallet.available_balance == Decimal("450.00")
    dash_deliv = m_client.get("/api/v1/dashboard/")
    assert Decimal(str(dash_deliv.data["platform_commission"])) == Decimal("50.00")

    # Over-refund must be rejected
    assert m_client.post(
        f"/api/v1/payments/{pay_obj.id}/refund/",
        {"amount": "999.00", "reason": "Too much"},
        format="json",
    ).status_code == 400

    # Full refund reverses payment, commission, AND debits released seller wallet earning cleanly
    rf = m_client.post(
        f"/api/v1/payments/{pay_obj.id}/refund/",
        {"amount": str(pay_obj.amount), "reason": "Returned by buyer"},
        format="json",
    )
    assert rf.status_code == 201
    pay_obj.refresh_from_db()
    wallet.refresh_from_db()
    assert pay_obj.status == Payment.Status.REFUNDED
    assert wallet.available_balance == Decimal("0.00")
    dash_after = m_client.get("/api/v1/dashboard/")
    assert Decimal(str(dash_after.data["platform_commission"])) == Decimal("0.00")
    assert Decimal(str(dash_after.data["total_refunded"])) == pay_obj.amount


@pytest.mark.django_db
def test_refund_appeal_blocked_before_delivery_and_manager_approval():
    from django.core.files.uploadedfile import SimpleUploadedFile

    from apps.payments.models import Payment

    manager = make_manager("refmgr@example.com", code="MGR-REF")
    _, seller = make_approved_seller("refseller@example.com", "Refund Shop", manager)
    customer = make_customer("refbuyer@example.com", name="Ref Buyer")
    cat = Category.objects.create(name="RefCat", slug="refcat")
    sub = SubCategory.objects.create(category=cat, name="RefSub", slug="refsub")
    prod = Product.objects.create(
        seller=seller,
        subcategory=sub,
        title="Refundable Item",
        slug="refundable-item",
        description="Test item",
        condition="GOOD",
        price=Decimal("400.00"),
        status=Product.Status.PUBLISHED,
    )
    Inventory.objects.create(product=prod, available_quantity=5)

    c_client = APIClient()
    c_client.force_authenticate(user=customer)
    addr = c_client.post(
        "/api/v1/addresses/",
        {"full_name": "Ref Buyer", "phone": "01711000999", "district": "Dhaka", "street_address": "Road 9"},
        format="json",
    )
    c_client.post("/api/v1/cart/items/", {"product": str(prod.id), "quantity": 1}, format="json")
    ord_res = c_client.post(
        "/api/v1/orders/checkout/",
        {"address_id": addr.data["id"], "shipping_zone": "INSIDE_DHAKA"},
        format="json",
    )
    order_id = ord_res.data["id"]
    so = SellerOrder.objects.get(order_id=order_id)

    # Mark paid upfront
    pay = c_client.post("/api/v1/payments/initiate/", {"order": order_id, "payment_method": "BKASH"}, format="json")
    m_client = APIClient()
    m_client.force_authenticate(user=manager)
    assert m_client.post(
        "/api/v1/payments/verify/",
        {"payment_id": pay.data["id"], "provider_transaction_id": "BK-REF-001"},
        format="json",
    ).status_code == 200

    # BEFORE delivery -> refund appeal must be strictly BLOCKED (400)
    blocked = c_client.post(
        "/api/v1/payments/refund-requests/",
        {"order": order_id, "refund_category": "DAMAGED", "reason": "Trying too early"},
        format="json",
    )
    assert blocked.status_code == 400

    # Still blocked while SHIPPED
    assert m_client.patch(
        f"/api/v1/shipping/fulfillments/{so.id}/status/",
        {"status": "SHIPPED", "courier_name": "Steadfast", "tracking_number": "REF-TRK-1"},
        format="json",
    ).status_code == 200
    assert c_client.post(
        "/api/v1/payments/refund-requests/",
        {"order": order_id, "refund_category": "DAMAGED", "reason": "Still in transit"},
        format="json",
    ).status_code == 400

    # After DELIVERED -> refund appeal with evidence is ALLOWED
    assert m_client.patch(
        f"/api/v1/shipping/fulfillments/{so.id}/status/",
        {"status": "DELIVERED", "courier_name": "Steadfast", "tracking_number": "REF-TRK-1"},
        format="json",
    ).status_code == 200

    proof = SimpleUploadedFile("proof.pdf", b"%PDF-1.4\n%proof\n", content_type="application/pdf")
    appeal = c_client.post(
        "/api/v1/payments/refund-requests/",
        {
            "order": order_id,
            "refund_category": "DAMAGED",
            "reason": "Box arrived torn and item scratched.",
            "payout_method": "BKASH",
            "payout_account": "01711000999",
            "evidence_file": proof,
        },
        format="multipart",
    )
    assert appeal.status_code == 201
    assert appeal.data["status"] == "PENDING"
    assert appeal.data["evidence_url"] is not None

    # Manager approves -> payment REFUNDED, commission drops to 0.00, seller wallet debited to 0.00
    decided = m_client.patch(
        f"/api/v1/payments/manage/refund-requests/{appeal.data['id']}/",
        {"action": "APPROVE", "manager_note": "Verified damage photo, refund approved."},
        format="json",
    )
    assert decided.status_code == 200
    assert decided.data["status"] == "COMPLETED"
    assert Payment.objects.get(pk=pay.data["id"]).status == Payment.Status.REFUNDED
    wallet = SellerWallet.objects.get(seller=seller)
    assert wallet.available_balance == Decimal("0.00")
    assert Decimal(str(m_client.get("/api/v1/dashboard/").data["platform_commission"])) == Decimal("0.00")




