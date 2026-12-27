from django.db import models
from django.db.models import Q

from core.models import UUIDModel


class Payment(UUIDModel):
    class Method(models.TextChoices):
        COD = "COD", "Cash on Delivery"
        BKASH = "BKASH", "bKash"
        NAGAD = "NAGAD", "Nagad"
        SSLCOMMERZ = "SSLCOMMERZ", "SSLCommerz"
        CARD = "CARD", "Card"

    class Status(models.TextChoices):
        PENDING = "PENDING", "Pending"
        PAID = "PAID", "Paid"
        FAILED = "FAILED", "Failed"
        REFUNDED = "REFUNDED", "Refunded"

    order = models.ForeignKey("orders.Order", on_delete=models.PROTECT, related_name="payments")
    payment_method = models.CharField(max_length=30, choices=Method.choices)
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING)
    paid_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "payments"
        ordering = ["-created_at"]
        constraints = [
            models.CheckConstraint(condition=Q(amount__gte=0), name="chk_payment_amount_nn"),
        ]


class PaymentTransaction(UUIDModel):
    payment = models.ForeignKey(Payment, on_delete=models.CASCADE, related_name="transactions")
    provider_transaction_id = models.CharField(max_length=150, unique=True, null=True, blank=True)
    transaction_type = models.CharField(max_length=30)
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    status = models.CharField(max_length=20)
    provider_response = models.JSONField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "payment_transactions"
        ordering = ["-created_at"]
        constraints = [
            models.CheckConstraint(condition=Q(amount__gte=0), name="chk_payment_tx_amount_nn"),
        ]


class Refund(UUIDModel):
    class Status(models.TextChoices):
        PENDING = "PENDING", "Pending"
        APPROVED = "APPROVED", "Approved"
        COMPLETED = "COMPLETED", "Completed"
        REJECTED = "REJECTED", "Rejected"

    class RefundCategory(models.TextChoices):
        DAMAGED = "DAMAGED", "Damaged Item"
        WRONG_ITEM = "WRONG_ITEM", "Wrong Item Received"
        DEFECTIVE = "DEFECTIVE", "Defective / Expired"
        MISSING_ITEM = "MISSING_ITEM", "Missing Item"
        QUALITY_ISSUE = "QUALITY_ISSUE", "Quality Issue"
        OTHER = "OTHER", "Other"

    payment = models.ForeignKey(Payment, on_delete=models.PROTECT, related_name="refunds")
    order = models.ForeignKey("orders.Order", on_delete=models.PROTECT, related_name="refunds")
    requested_by = models.ForeignKey(
        "accounts.User",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="refund_requests",
    )
    manager = models.ForeignKey(
        "accounts.ManagerProfile",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="processed_refunds",
    )
    amount = models.DecimalField(max_digits=12, decimal_places=2)
    refund_category = models.CharField(
        max_length=30, choices=RefundCategory.choices, blank=True, default=""
    )
    reason = models.TextField()
    evidence_file = models.FileField(upload_to="refund_evidence/", null=True, blank=True)
    payout_method = models.CharField(max_length=30, blank=True, default="")
    payout_account = models.CharField(max_length=150, blank=True, default="")
    manager_note = models.TextField(blank=True, default="")
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.PENDING)
    updated_at = models.DateTimeField(auto_now=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "refunds"
        ordering = ["-created_at"]
        constraints = [
            models.CheckConstraint(condition=Q(amount__gt=0), name="chk_refund_amount_pos"),
        ]
