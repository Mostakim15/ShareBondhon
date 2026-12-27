"""Transactional checkout, multi-vendor order splitting, and cancellation services."""

from collections import defaultdict
from decimal import Decimal

from django.db import transaction

from apps.addresses.models import Address
from apps.cart.models import Cart
from apps.commissions.services import (
    record_item_commission,
    reverse_seller_order_commissions,
    settle_seller_order_commissions,
)
from apps.inventory.services import consume_order_reservations, release_order_reservations, reserve_stock
from apps.notifications.services import create_notification
from apps.orders.models import Order, OrderItem, OrderStatusHistory, SellerOrder
from apps.wallets.services import (
    credit_pending_earning,
    release_earning_to_available,
    reverse_pending_earning,
)
from core.exceptions import DomainError, InvalidStateTransitionError
from core.utils import generate_reference_number


@transaction.atomic
def checkout_cart(*, user, shipping_address: Address, shipping_per_seller: Decimal = Decimal("0.00")) -> Order:
    """Convert the customer's cart into a multi-vendor Order with SellerOrders."""
    customer = user.customer_profile
    cart = (
        Cart.objects.select_for_update()
        .prefetch_related("items__product__seller", "items__product__subcategory__category")
        .filter(customer=customer)
        .first()
    )
    if not cart or not cart.items.exists():
        raise DomainError("Your cart is empty.")

    grouped = defaultdict(list)
    for item in cart.items.all():
        grouped[item.product.seller].append(item)

    subtotal = Decimal("0.00")
    shipping_total = shipping_per_seller * len(grouped)

    order = Order.objects.create(
        order_number=generate_reference_number("ORD"),
        customer=customer,
        subtotal=Decimal("0.00"),
        shipping_total=shipping_total,
        discount_total=Decimal("0.00"),
        grand_total=Decimal("0.00"),
        order_status=Order.OrderStatus.PLACED,
        payment_status=Order.PaymentStatus.UNPAID,
        shipping_address_snapshot=shipping_address.to_snapshot(),
    )

    for seller, items in grouped.items():
        so_subtotal = Decimal("0.00")
        seller_order = SellerOrder.objects.create(
            order=order,
            seller=seller,
            subtotal=Decimal("0.00"),
            shipping_charge=shipping_per_seller,
            status=Order.OrderStatus.PLACED,
        )
        so_commission = Decimal("0.00")
        so_earning = Decimal("0.00")

        for cart_item in items:
            product = cart_item.product
            reserve_stock(
                product=product,
                quantity=cart_item.quantity,
                order_id=order.id,
                actor=user,
            )
            line_subtotal = product.price * cart_item.quantity
            order_item = OrderItem.objects.create(
                seller_order=seller_order,
                product=product,
                product_title=product.title,
                unit_price=product.price,
                quantity=cart_item.quantity,
                subtotal=line_subtotal,
                product_snapshot={
                    "id": str(product.id),
                    "title": product.title,
                    "brand": product.brand,
                    "condition": product.condition,
                    "unit_price": str(product.price),
                    "category": product.subcategory.category.name,
                    "subcategory": product.subcategory.name,
                },
            )
            comm_tx = record_item_commission(
                order_item=order_item,
                seller=seller,
                category=product.subcategory.category,
            )
            so_subtotal += line_subtotal
            so_commission += comm_tx.commission_amount
            so_earning += comm_tx.seller_earning

        seller_order.subtotal = so_subtotal
        seller_order.commission_amount = so_commission
        seller_order.seller_earning = so_earning
        seller_order.save(update_fields=["subtotal", "commission_amount", "seller_earning"])
        subtotal += so_subtotal

        credit_pending_earning(
            seller=seller,
            amount=so_earning,
            reference_id=seller_order.id,
        )
        create_notification(
            user=seller.user,
            title="New order received",
            message=f"You received sub-order for {order.order_number}.",
            notification_type="ORDER",
        )

    order.subtotal = subtotal
    order.grand_total = subtotal + shipping_total
    order.save(update_fields=["subtotal", "grand_total", "updated_at"])

    OrderStatusHistory.objects.create(
        order=order,
        old_status="",
        new_status=Order.OrderStatus.PLACED,
        note="Order placed from cart checkout.",
    )
    cart.items.all().delete()

    create_notification(
        user=user,
        title="Order placed",
        message=f"Your order {order.order_number} has been placed successfully.",
        notification_type="ORDER",
    )
    return order


@transaction.atomic
def cancel_order(*, order: Order, actor_user, reason: str = "") -> Order:
    if order.order_status in (Order.OrderStatus.DELIVERED, Order.OrderStatus.CANCELLED):
        raise InvalidStateTransitionError("Delivered or already cancelled orders cannot be cancelled.")

    old_status = order.order_status
    order.order_status = Order.OrderStatus.CANCELLED
    order.save(update_fields=["order_status", "updated_at"])

    # Reverse pending seller earnings and pending commissions for every un-cancelled sub-order
    for so in order.seller_orders.select_related("seller").exclude(status=Order.OrderStatus.CANCELLED):
        so.status = Order.OrderStatus.CANCELLED
        so.save(update_fields=["status"])
        reverse_seller_order_commissions(so)
        reverse_pending_earning(
            seller=so.seller,
            amount=so.seller_earning,
            reference_id=so.id,
        )

    release_order_reservations(order_id=order.id, actor=actor_user)

    OrderStatusHistory.objects.create(
        order=order,
        manager=getattr(actor_user, "manager_profile", None),
        old_status=old_status,
        new_status=Order.OrderStatus.CANCELLED,
        note=reason or "Cancelled.",
    )
    return order


@transaction.atomic
def mark_order_delivered(*, order: Order, actor_user) -> Order:
    old_status = order.order_status
    order.order_status = Order.OrderStatus.DELIVERED
    order.save(update_fields=["order_status", "updated_at"])

    for so in order.seller_orders.select_related("seller").exclude(
        status__in=(Order.OrderStatus.DELIVERED, Order.OrderStatus.CANCELLED)
    ):
        so.status = Order.OrderStatus.DELIVERED
        so.save(update_fields=["status"])
        settle_seller_order_commissions(so)
        release_earning_to_available(
            seller=so.seller,
            amount=so.seller_earning,
            reference_id=so.id,
        )

    consume_order_reservations(order_id=order.id, actor=actor_user)
    OrderStatusHistory.objects.create(
        order=order,
        manager=getattr(actor_user, "manager_profile", None),
        old_status=old_status,
        new_status=Order.OrderStatus.DELIVERED,
        note="Marked delivered.",
    )
    return order
