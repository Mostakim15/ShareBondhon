from decimal import Decimal

from django.db import models
from django.db.models import F, Q

from core.models import UUIDModel


class CommissionRate(UUIDModel):
    category = models.ForeignKey(
        "categories.Category",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="commission_rates",
    )
    rate = models.DecimalField(max_digits=5, decimal_places=2)
    effective_from = models.DateTimeField()
    effective_until = models.DateTimeField(null=True, blank=True)
    is_active = models.BooleanField(default=True)
    created_by = models.ForeignKey(
        "accounts.AdminProfile",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="created_commission_rates",
    )

    class Meta:
        db_table = "commission_rates"
        ordering = ["-effective_from"]
        constraints = [
            models.CheckConstraint(
                condition=Q(rate__gte=Decimal("0.00")) & Q(rate__lte=Decimal("100.00")),
                name="chk_commission_rate_bounds",
            ),
            models.CheckConstraint(
                condition=Q(effective_until__isnull=True) | Q(effective_until__gt=F("effective_from")),
                name="chk_commission_effective_window",
            ),
        ]

    def __str__(self):
        target = self.category.name if self.category else "GLOBAL"
        return f"{target}: {self.rate}%"


class CommissionTransaction(UUIDModel):
    class Status(models.TextChoices):
        PENDING = "PENDING", "Pending"
        SETTLED = "SETTLED", "Settled"
        REVERSED = "REVERSED", "Reversed"

    order_item = models.ForeignKey(
        "orders.OrderItem",
        on_delete=models.PROTECT,
        related_name="commission_transactions",
    )
    seller = models.ForeignKey(
        "sellers.SellerProfile",
        on_delete=models.PROTECT,
        related_name="commission_transactions",
    )
    commission_rate = models.ForeignKey(
        CommissionRate,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="transactions",
    )
    rate_snapshot = models.DecimalField(max_digits=5, decimal_places=2)
    sale_amount = models.DecimalField(max_digits=12, decimal_places=2)
    commission_amount = models.DecimalField(max_digits=12, decimal_places=2)
    seller_earning = models.DecimalField(max_digits=12, decimal_places=2)
    transaction_type = models.CharField(max_length=30, default="SALE")
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "commission_transactions"
        ordering = ["-created_at"]
        constraints = [
            models.CheckConstraint(
                condition=Q(rate_snapshot__gte=0) & Q(rate_snapshot__lte=100),
                name="chk_comm_tx_rate_bounds",
            ),
            models.CheckConstraint(condition=Q(sale_amount__gte=0), name="chk_comm_tx_sale_nn"),
            models.CheckConstraint(condition=Q(commission_amount__gte=0), name="chk_comm_tx_amt_nn"),
            models.CheckConstraint(condition=Q(seller_earning__gte=0), name="chk_comm_tx_earning_nn"),
        ]
        indexes = [
            models.Index(fields=["seller", "created_at"], name="idx_comm_seller_created"),
        ]
