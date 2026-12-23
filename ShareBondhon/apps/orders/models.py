"""Order, SellerOrder, OrderItem, and OrderStatusHistory models (ERD aligned)."""

from decimal import Decimal

from django.db import models
from django.db.models import Q

from core.models import BaseModel, UUIDModel


class Order(BaseModel):
    """Customer parent order (orders table)."""

    class OrderStatus(models.TextChoices):
        PLACED = "PLACED", "Placed"
        CONFIRMED = "CONFIRMED", "Confirmed"
        PROCESSING = "PROCESSING", "Processing"
        SHIPPED = "SHIPPED", "Shipped"
        DELIVERED = "DELIVERED", "Delivered"
        CANCELLED = "CANCELLED", "Cancelled"

    class PaymentStatus(models.TextChoices):
        UNPAID = "UNPAID", "Unpaid"
        PENDING = "PENDING", "Pending"
        PAID = "PAID", "Paid"
        REFUNDED = "REFUNDED", "Refunded"
        PARTIAL_REFUND = "PARTIAL_REFUND", "Partial Refund"

    order_number = models.CharField(max_length=40, unique=True)
    customer = models.ForeignKey(
        "accounts.CustomerProfile",
        on_delete=models.PROTECT,
        related_name="orders",
    )
    subtotal = models.DecimalField(max_digits=12, decimal_places=2)
    shipping_total = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal("0.00"))
    discount_total = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal("0.00"))
    grand_total = models.DecimalField(max_digits=12, decimal_places=2)
    order_status = models.CharField(
        max_length=30,
        choices=OrderStatus.choices,
        default=OrderStatus.PLACED,
        db_index=True,
    )
    payment_status = models.CharField(
        max_length=30,
        choices=PaymentStatus.choices,
        default=PaymentStatus.UNPAID,
        db_index=True,
    )
    shipping_address_snapshot = models.JSONField()

    class Meta:
        db_table = "orders"
        ordering = ["-created_at"]
        constraints = [
            models.CheckConstraint(condition=Q(subtotal__gte=0), name="chk_order_subtotal_nn"),
            models.CheckConstraint(condition=Q(shipping_total__gte=0), name="chk_order_shipping_nn"),
            models.CheckConstraint(condition=Q(discount_total__gte=0), name="chk_order_discount_nn"),
            models.CheckConstraint(condition=Q(grand_total__gte=0), name="chk_order_grand_total_nn"),
        ]
        indexes = [
            models.Index(fields=["customer", "created_at"], name="idx_orders_customer_created"),
        ]

    def __str__(self):
        return f"{self.order_number} ({self.order_status})"


class SellerOrder(UUIDModel):
    """Seller-specific sub-order split from a parent Order (seller_orders table)."""

    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="seller_orders")
    seller = models.ForeignKey(
        "sellers.SellerProfile",
        on_delete=models.PROTECT,
        related_name="seller_orders",
    )
    subtotal = models.DecimalField(max_digits=12, decimal_places=2)
    shipping_charge = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal("0.00"))
    commission_amount = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal("0.00"))
    seller_earning = models.DecimalField(max_digits=12, decimal_places=2, default=Decimal("0.00"))
    status = models.CharField(
        max_length=30,
        choices=Order.OrderStatus.choices,
        default=Order.OrderStatus.PLACED,
        db_index=True,
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "seller_orders"
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(fields=["order", "seller"], name="uniq_seller_order_pair"),
            models.CheckConstraint(condition=Q(subtotal__gte=0), name="chk_so_subtotal_nn"),
            models.CheckConstraint(condition=Q(shipping_charge__gte=0), name="chk_so_shipping_nn"),
            models.CheckConstraint(condition=Q(commission_amount__gte=0), name="chk_so_commission_nn"),
            models.CheckConstraint(condition=Q(seller_earning__gte=0), name="chk_so_earning_nn"),
        ]
        indexes = [
            models.Index(fields=["seller", "status"], name="idx_seller_orders_status"),
        ]

    def __str__(self):
        return f"{self.order.order_number} / {self.seller.shop_name}"


class OrderItem(UUIDModel):
    """Line item belonging to a SellerOrder (order_items table)."""

    seller_order = models.ForeignKey(
        SellerOrder,
        on_delete=models.CASCADE,
        related_name="items",
    )
    product = models.ForeignKey(
        "products.Product",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="order_items",
    )
    product_title = models.CharField(max_length=250)
    unit_price = models.DecimalField(max_digits=12, decimal_places=2)
    quantity = models.PositiveIntegerField()
    subtotal = models.DecimalField(max_digits=12, decimal_places=2)
    product_snapshot = models.JSONField()

    class Meta:
        db_table = "order_items"
        constraints = [
            models.CheckConstraint(condition=Q(unit_price__gte=0), name="chk_oi_price_nn"),
            models.CheckConstraint(condition=Q(quantity__gt=0), name="chk_oi_qty_pos"),
            models.CheckConstraint(condition=Q(subtotal__gte=0), name="chk_oi_subtotal_nn"),
        ]

    def __str__(self):
        return f"{self.product_title} x{self.quantity}"


class OrderStatusHistory(UUIDModel):
    """Audit trail of order status changes (order_status_history table)."""

    order = models.ForeignKey(Order, on_delete=models.CASCADE, related_name="status_history")
    manager = models.ForeignKey(
        "accounts.ManagerProfile",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="order_status_changes",
    )
    old_status = models.CharField(max_length=30, blank=True, default="")
    new_status = models.CharField(max_length=30)
    note = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "order_status_history"
        ordering = ["-created_at"]
