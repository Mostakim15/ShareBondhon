"""Manager product approval review and status history models."""

from django.db import models

from apps.products.models.product import Product
from core.models import UUIDModel


class ProductApprovalReview(UUIDModel):
    """Manager review decision on a product listing (product_reviews table)."""

    class Decision(models.TextChoices):
        APPROVED = "APPROVED", "Approved"
        REJECTED = "REJECTED", "Rejected"

    product = models.ForeignKey(
        Product,
        on_delete=models.CASCADE,
        related_name="approval_reviews",
    )
    manager = models.ForeignKey(
        "accounts.ManagerProfile",
        on_delete=models.PROTECT,
        related_name="product_approval_reviews",
    )
    decision = models.CharField(max_length=30, choices=Decision.choices)
    remarks = models.TextField(blank=True, default="")
    reviewed_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "product_reviews"
        ordering = ["-reviewed_at"]

    def __str__(self):
        return f"{self.product.title} - {self.decision}"


class ProductStatusHistory(UUIDModel):
    """Audit trail of product lifecycle transitions (product_status_history table)."""

    product = models.ForeignKey(
        Product,
        on_delete=models.CASCADE,
        related_name="status_history",
    )
    manager = models.ForeignKey(
        "accounts.ManagerProfile",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="product_status_changes",
    )
    old_status = models.CharField(max_length=30, blank=True, default="")
    new_status = models.CharField(max_length=30)
    reason = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "product_status_history"
        ordering = ["-created_at"]
