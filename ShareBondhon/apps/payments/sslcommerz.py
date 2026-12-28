"""SSLCommerz v4 payment gateway integration (stdlib urllib, zero extra deps)."""

import json
import time
import urllib.error
import urllib.parse
import urllib.request
from decimal import Decimal

from django.conf import settings


class SSLCommerzError(Exception):
    """Raised when SSLCommerz configuration or gateway API call fails."""


def is_configured() -> bool:
    return bool(settings.SSLCOMMERZ_STORE_ID and settings.SSLCOMMERZ_STORE_PASS)


def build_transaction_id(payment) -> str:
    short_id = str(payment.id).replace("-", "")[:10].upper()
    return f"SB_{short_id}_{int(time.time())}"


def create_session(*, payment, order, user, tran_id: str, backend_url: str | None = None) -> dict:
    """Create a hosted checkout session on SSLCommerz v4 and return parsed JSON."""
    if not is_configured():
        raise SSLCommerzError(
            "SSLCommerz credentials are not configured. Set SSLCOMMERZ_STORE_ID and "
            "SSLCOMMERZ_STORE_PASS in .env."
        )

    base = (backend_url or settings.BACKEND_URL).rstrip("/")
    addr = order.shipping_address_snapshot or {}
    customer_name = (
        addr.get("full_name")
        or getattr(getattr(user, "customer_profile", None), "full_name", "")
        or user.username
        or "ShareBondhon Customer"
    )
    customer_phone = addr.get("phone") or "01700000000"
    customer_addr = addr.get("street_address") or addr.get("area") or "Dhaka"
    customer_city = addr.get("district") or addr.get("division") or "Dhaka"
    customer_postcode = addr.get("postal_code") or "1000"

    payload = {
        "store_id": settings.SSLCOMMERZ_STORE_ID,
        "store_passwd": settings.SSLCOMMERZ_STORE_PASS,
        "total_amount": f"{Decimal(payment.amount):.2f}",
        "currency": "BDT",
        "tran_id": tran_id,
        "success_url": f"{base}/api/v1/payments/sslcommerz/success/",
        "fail_url": f"{base}/api/v1/payments/sslcommerz/fail/",
        "cancel_url": f"{base}/api/v1/payments/sslcommerz/cancel/",
        "ipn_url": f"{base}/api/v1/payments/sslcommerz/ipn/",
        "cus_name": str(customer_name)[:50],
        "cus_email": str(user.email)[:50],
        "cus_add1": str(customer_addr)[:50],
        "cus_city": str(customer_city)[:50],
        "cus_postcode": str(customer_postcode)[:30],
        "cus_country": "Bangladesh",
        "cus_phone": str(customer_phone)[:20],
        "shipping_method": "NO",
        "product_name": f"ShareBondhon Order {order.order_number}"[:250],
        "product_category": "Marketplace",
        "product_profile": "general",
        "value_a": str(payment.id),
        "value_b": str(order.id),
    }

    url = f"{settings.SSLCOMMERZ_BASE_URL}/gwprocess/v4/api.php"
    encoded = urllib.parse.urlencode(payload).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=encoded,
        headers={
            "Content-Type": "application/x-www-form-urlencoded",
            "Accept": "application/json",
            "User-Agent": "ShareBondhon-Django/1.0",
        },
        method="POST",
    )

    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            raw_body = resp.read().decode("utf-8")
    except urllib.error.HTTPError as exc:
        body = exc.read().decode("utf-8", errors="ignore")
        raise SSLCommerzError(f"SSLCommerz HTTP {exc.code}: {body[:200]}") from exc
    except urllib.error.URLError as exc:
        raise SSLCommerzError(f"Could not reach SSLCommerz gateway: {exc.reason}") from exc

    try:
        data = json.loads(raw_body)
    except json.JSONDecodeError as exc:
        raise SSLCommerzError("SSLCommerz returned an invalid JSON response.") from exc

    if data.get("status") != "SUCCESS" or not data.get("GatewayPageURL"):
        reason = data.get("failedreason") or data.get("status") or "Unknown gateway error"
        raise SSLCommerzError(f"SSLCommerz session failed: {reason}")

    return data


def validate_transaction(val_id: str) -> dict:
    """Validate a completed transaction against SSLCommerz's server-side validation API."""
    if not is_configured():
        raise SSLCommerzError("SSLCommerz credentials are not configured.")
    if not val_id:
        raise SSLCommerzError("Missing val_id for SSLCommerz validation.")

    params = urllib.parse.urlencode(
        {
            "val_id": val_id,
            "store_id": settings.SSLCOMMERZ_STORE_ID,
            "store_passwd": settings.SSLCOMMERZ_STORE_PASS,
            "format": "json",
        }
    )
    url = f"{settings.SSLCOMMERZ_BASE_URL}/validator/api/validationserverAPI.php?{params}"
    req = urllib.request.Request(
        url,
        headers={"Accept": "application/json", "User-Agent": "ShareBondhon-Django/1.0"},
        method="GET",
    )

    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            raw_body = resp.read().decode("utf-8")
    except urllib.error.HTTPError as exc:
        body = exc.read().decode("utf-8", errors="ignore")
        raise SSLCommerzError(f"Validation HTTP {exc.code}: {body[:200]}") from exc
    except urllib.error.URLError as exc:
        raise SSLCommerzError(f"Validation request failed: {exc.reason}") from exc

    try:
        return json.loads(raw_body)
    except json.JSONDecodeError as exc:
        raise SSLCommerzError("SSLCommerz validator returned invalid JSON.") from exc


def sanitize_gateway_response(data: dict) -> dict:
    """Strip sensitive fields before persisting gateway JSON into database."""
    blocked = {"store_passwd", "store_id", "verify_sign", "verify_key"}
    return {k: v for k, v in (data or {}).items() if k not in blocked}


def create_donation_session(*, donation, email: str, tran_id: str, backend_url: str | None = None) -> dict:
    """Create a hosted SSLCommerz v4 checkout session for a money donation."""
    if not is_configured():
        raise SSLCommerzError(
            "SSLCommerz credentials are not configured. Set SSLCOMMERZ_STORE_ID and "
            "SSLCOMMERZ_STORE_PASS in .env."
        )

    base = (backend_url or settings.BACKEND_URL).rstrip("/")
    payload = {
        "store_id": settings.SSLCOMMERZ_STORE_ID,
        "store_passwd": settings.SSLCOMMERZ_STORE_PASS,
        "total_amount": f"{Decimal(donation.amount):.2f}",
        "currency": "BDT",
        "tran_id": tran_id,
        "success_url": f"{base}/api/v1/dashboard/donations/sslcommerz/success/",
        "fail_url": f"{base}/api/v1/dashboard/donations/sslcommerz/fail/",
        "cancel_url": f"{base}/api/v1/dashboard/donations/sslcommerz/cancel/",
        "ipn_url": f"{base}/api/v1/dashboard/donations/sslcommerz/ipn/",
        "cus_name": str(donation.donor_name or "ShareBondhon Donor")[:50],
        "cus_email": str(email or "donor@sharebondhon.test")[:50],
        "cus_add1": "Dhaka",
        "cus_city": "Dhaka",
        "cus_postcode": "1000",
        "cus_country": "Bangladesh",
        "cus_phone": str(donation.phone or "01700000000")[:20],
        "shipping_method": "NO",
        "product_name": f"ShareBondhon Donation {donation.reference_code} ({donation.purpose})"[:250],
        "product_category": "Donation",
        "product_profile": "non-physical-goods",
        "value_a": str(donation.id),
        "value_b": "DONATION",
    }

    url = f"{settings.SSLCOMMERZ_BASE_URL}/gwprocess/v4/api.php"
    encoded = urllib.parse.urlencode(payload).encode("utf-8")
    req = urllib.request.Request(
        url,
        data=encoded,
        headers={
            "Content-Type": "application/x-www-form-urlencoded",
            "Accept": "application/json",
            "User-Agent": "ShareBondhon-Django/1.0",
        },
        method="POST",
    )

    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
            raw_body = resp.read().decode("utf-8")
    except urllib.error.HTTPError as exc:
        body = exc.read().decode("utf-8", errors="ignore")
        raise SSLCommerzError(f"SSLCommerz HTTP {exc.code}: {body[:200]}") from exc
    except urllib.error.URLError as exc:
        raise SSLCommerzError(f"Could not reach SSLCommerz gateway: {exc.reason}") from exc

    try:
        data = json.loads(raw_body)
    except json.JSONDecodeError as exc:
        raise SSLCommerzError("SSLCommerz returned an invalid JSON response.") from exc

    if data.get("status") != "SUCCESS" or not data.get("GatewayPageURL"):
        reason = data.get("failedreason") or data.get("status") or "Unknown gateway error"
        raise SSLCommerzError(f"SSLCommerz session failed: {reason}")

    return data
