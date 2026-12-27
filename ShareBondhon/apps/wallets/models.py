from decimal import Decimal

from django.db import models
from django.db.models import Q

from core.models import UUIDModel


class SellerWallet(UUIDModel):
    seller = models.OneToOneField(
        "sellers.SellerProfile",
        on_delete=models.CASCADE,
        related_name="wallet",
    )
    available_balance = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal("0.00"))
    pending_balance = models.DecimalField(max_digits=14, decimal_places=2, default=Decimal("0.00"))
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "seller_wallets"
        constraints = [
            models.CheckConstraint(
                condition=Q(available_balance__gte=0),
                name="chk_wallet_avail_nn",
            ),
            models.CheckConstraint(
                condition=Q(pending_balance__gte=0),
                name="chk_wallet_pending_nn",
            ),
        ]

    def __str__(self):
        return f"Wallet: {self.seller.shop_name} (avail={self.available_balance})"


class SellerPayout(UUIDModel):
    class Status(models.TextChoices):
        PENDING = "PENDING", "Pending"
        APPROVED = "APPROVED", "Approved"
        PAID = "PAID", "Paid"
        REJECTED = "REJECTED", "Rejected"

    seller = models.ForeignKey(
        "sellers.SellerProfile",
        on_delete=models.PROTECT,
        related_name="payouts",
    )
    payout_number = models.CharField(max_length=40, unique=True)
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    payment_method = models.CharField(max_length=30)
    account_reference = models.CharField(max_length=150, blank=True, default="")
    payment_details = models.JSONField(default=dict, blank=True)
    supporting_document = models.FileField(upload_to="payout_docs/", null=True, blank=True)
    transfer_reference = models.CharField(max_length=120, blank=True, default="")
    manager_note = models.TextField(blank=True, default="")
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING)
    processed_by = models.ForeignKey(
        "accounts.AdminProfile",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="processed_payouts",
    )
    processed_at = models.DateTimeField(null=True, blank=True)
    updated_at = models.DateTimeField(auto_now=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "seller_payouts"
        ordering = ["-created_at"]
        constraints = [
            models.CheckConstraint(condition=Q(amount__gt=0), name="chk_payout_amount_pos"),
        ]


class FinancialTransaction(UUIDModel):
    wallet = models.ForeignKey(
        SellerWallet,
        on_delete=models.PROTECT,
        related_name="transactions",
    )
    payout = models.ForeignKey(
        SellerPayout,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="financial_transactions",
    )
    transaction_type = models.CharField(max_length=40)
    amount = models.DecimalField(max_digits=14, decimal_places=2)
    balance_after = models.DecimalField(max_digits=14, decimal_places=2)
    reference_type = models.CharField(max_length=40, blank=True, default="")
    reference_id = models.UUIDField(null=True, blank=True)
    status = models.CharField(max_length=20, default="COMPLETED")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "financial_transactions"
        ordering = ["-created_at"]


class SellerPaymentMethod(UUIDModel):
    """Saved seller payout destination (strictly capped at 2 per seller)."""

    seller = models.ForeignKey(
        "sellers.SellerProfile",
        on_delete=models.CASCADE,
        related_name="saved_payment_methods",
    )
    label = models.CharField(max_length=80, blank=True, default="")
    payment_method = models.CharField(max_length=30)
    account_reference = models.CharField(max_length=150, blank=True, default="")
    payment_details = models.JSONField(default=dict, blank=True)
    is_default = models.BooleanField(default=False)
    updated_at = models.DateTimeField(auto_now=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "seller_payment_methods"
        ordering = ["-is_default", "-created_at"]

    def __str__(self):
        return f"{self.seller.shop_name} — {self.payment_method} ({self.account_reference})"
