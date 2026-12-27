"""Commission lookup and calculation services (default 10%)."""

from decimal import Decimal, ROUND_HALF_UP

from django.db.models import Q
from django.utils import timezone

from apps.commissions.models import CommissionRate, CommissionTransaction
from core.constants import DEFAULT_COMMISSION_RATE


def get_active_commission_rate(category=None) -> tuple[Decimal, CommissionRate | None]:
    """Return the active category-specific rate, falling back to global or 10%."""
    now = timezone.now()
    base_qs = CommissionRate.objects.filter(
        is_active=True,
        effective_from__lte=now,
    ).filter(Q(effective_until__isnull=True) | Q(effective_until__gt=now))

    rate_obj = None
    if category is not None:
        rate_obj = base_qs.filter(category=category).first()
    if rate_obj is None:
        rate_obj = base_qs.filter(category__isnull=True).first()
    if rate_obj is not None:
        return rate_obj.rate, rate_obj
    return DEFAULT_COMMISSION_RATE, None


def calculate_commission(sale_amount: Decimal, rate: Decimal) -> tuple[Decimal, Decimal]:
    """Compute (commission_amount, seller_earning) rounded to 2 decimal places."""
    commission_amount = (sale_amount * rate / Decimal("100.00")).quantize(
        Decimal("0.01"), rounding=ROUND_HALF_UP
    )
    seller_earning = (sale_amount - commission_amount).quantize(
        Decimal("0.01"), rounding=ROUND_HALF_UP
    )
    return commission_amount, seller_earning


def record_item_commission(*, order_item, seller, category=None) -> CommissionTransaction:
    rate, rate_obj = get_active_commission_rate(category=category)
    comm_amt, earning = calculate_commission(order_item.subtotal, rate)
    return CommissionTransaction.objects.create(
        order_item=order_item,
        seller=seller,
        commission_rate=rate_obj,
        rate_snapshot=rate,
        sale_amount=order_item.subtotal,
        commission_amount=comm_amt,
        seller_earning=earning,
        transaction_type="SALE",
        status=CommissionTransaction.Status.PENDING,
    )


def settle_seller_order_commissions(seller_order) -> int:
    """Mark all PENDING commission transactions for a delivered SellerOrder as SETTLED."""
    return CommissionTransaction.objects.filter(
        order_item__seller_order=seller_order,
        status=CommissionTransaction.Status.PENDING,
    ).update(status=CommissionTransaction.Status.SETTLED)


def reverse_seller_order_commissions(seller_order) -> int:
    """Mark all PENDING commission transactions for a cancelled SellerOrder as REVERSED."""
    return CommissionTransaction.objects.filter(
        order_item__seller_order=seller_order,
        status=CommissionTransaction.Status.PENDING,
    ).update(status=CommissionTransaction.Status.REVERSED)


def reverse_all_seller_order_commissions(seller_order) -> int:
    """Mark both PENDING and SETTLED commission transactions as REVERSED on a full refund."""
    return CommissionTransaction.objects.filter(
        order_item__seller_order=seller_order,
        status__in=[CommissionTransaction.Status.PENDING, CommissionTransaction.Status.SETTLED],
    ).update(status=CommissionTransaction.Status.REVERSED)
