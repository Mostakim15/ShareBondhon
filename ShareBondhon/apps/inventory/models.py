"""Inventory, stock movement, and stock reservation models."""

from django.conf import settings
from django.db import models
from django.db.models import Q

from core.models import UUIDModel


class Inventory(UUIDModel):
    """Real-time stock ledger per product (product_inventory table)."""

    product = models.OneToOneField(
        "products.Product",
        on_delete=models.CASCADE,
        related_name="inventory",
    )
    available_quantity = models.IntegerField(default=0)
    reserved_quantity = models.IntegerField(default=0)
    sold_quantity = models.IntegerField(default=0)
    low_stock_threshold = models.PositiveIntegerField(default=5)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "product_inventory"
        verbose_name_plural = "inventories"
        constraints = [
            models.CheckConstraint(
                condition=Q(available_quantity__gte=0),
                name="chk_inventory_available_non_neg",
            ),
            models.CheckConstraint(
                condition=Q(reserved_quantity__gte=0),
                name="chk_inventory_reserved_non_neg",
            ),
            models.CheckConstraint(
                condition=Q(sold_quantity__gte=0),
                name="chk_inventory_sold_non_neg",
            ),
        ]

    def __str__(self):
        return f"{self.product.title}: avail={self.available_quantity}, res={self.reserved_quantity}"

    @property
    def is_low_stock(self) -> bool:
        return self.available_quantity <= self.low_stock_threshold


class StockMovement(UUIDModel):
    """Immutable log of every inventory change."""

    class MovementType(models.TextChoices):
        RESTOCK = "RESTOCK", "Restock"
        ADJUSTMENT = "ADJUSTMENT", "Adjustment"
        RESERVE = "RESERVE", "Reserve"
        RELEASE = "RELEASE", "Release"
        SALE = "SALE", "Sale"
        RETURN = "RETURN", "Return"

    inventory = models.ForeignKey(
        Inventory,
        on_delete=models.CASCADE,
        related_name="movements",
    )
    movement_type = models.CharField(max_length=20, choices=MovementType.choices)
    quantity_delta = models.IntegerField()
    note = models.TextField(blank=True, default="")
    reference_id = models.UUIDField(null=True, blank=True)
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="stock_movements",
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "stock_movements"
        ordering = ["-created_at"]


class StockReservation(UUIDModel):
    """Tracks stock reserved for a specific order before delivery/cancellation."""

    class Status(models.TextChoices):
        ACTIVE = "ACTIVE", "Active"
        RELEASED = "RELEASED", "Released"
        CONSUMED = "CONSUMED", "Consumed"

    inventory = models.ForeignKey(
        Inventory,
        on_delete=models.CASCADE,
        related_name="reservations",
    )
    order_id = models.UUIDField(db_index=True)
    quantity = models.PositiveIntegerField()
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.ACTIVE)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "stock_reservations"
        ordering = ["-created_at"]
