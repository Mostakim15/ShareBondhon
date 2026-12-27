"""Seller models aligned with the ShareBondhon ERD."""

from django.conf import settings
from django.db import models

from core.models import UUIDModel


class SellerProfile(UUIDModel):
    """Seller shop profile mapped to seller_profiles table."""

    class BusinessType(models.TextChoices):
        INDIVIDUAL = "INDIVIDUAL", "Individual"
        SHOP = "SHOP", "Shop"
        PHARMACY = "PHARMACY", "Pharmacy"
        ORGANIZATION = "ORGANIZATION", "Organization"

    class Status(models.TextChoices):
        PENDING = "PENDING", "Pending"
        APPROVED = "APPROVED", "Approved"
        REJECTED = "REJECTED", "Rejected"
        SUSPENDED = "SUSPENDED", "Suspended"

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="seller_profile",
    )
    business_address = models.ForeignKey(
        "addresses.Address",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="seller_businesses",
    )
    shop_name = models.CharField(max_length=200)
    shop_slug = models.SlugField(max_length=220, unique=True)
    shop_description = models.TextField(blank=True, default="")
    profile_image = models.FileField(
        upload_to="sellers/avatars/",
        null=True,
        blank=True,
    )
    business_type = models.CharField(
        max_length=30,
        choices=BusinessType.choices,
        default=BusinessType.INDIVIDUAL,
    )
    seller_status = models.CharField(
        max_length=30,
        choices=Status.choices,
        default=Status.PENDING,
        db_index=True,
    )
    applied_at = models.DateTimeField(auto_now_add=True)
    approved_at = models.DateTimeField(null=True, blank=True)
    approved_by = models.ForeignKey(
        "accounts.ManagerProfile",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="approved_sellers",
    )

    class Meta:
        db_table = "seller_profiles"
        ordering = ["-applied_at"]

    def get_profile_completion(self) -> dict:
        """Compute deterministic seller profile completion percentage (0..100)."""
        has_docs = (
            self.documents.exists()
            if self.pk
            else False
        )
        checks = [
            {
                "key": "shop_name",
                "weight": 15,
                "completed": bool((self.shop_name or "").strip()),
                "label_en": "Shop name",
                "label_bn": "দোকানের নাম",
            },
            {
                "key": "shop_description",
                "weight": 15,
                "completed": bool((self.shop_description or "").strip()),
                "label_en": "Shop description",
                "label_bn": "দোকানের বিবরণ",
            },
            {
                "key": "business_type",
                "weight": 10,
                "completed": bool(self.business_type),
                "label_en": "Business type",
                "label_bn": "ব্যবসার ধরণ",
            },
            {
                "key": "business_address",
                "weight": 20,
                "completed": bool(self.business_address_id),
                "label_en": "Business address",
                "label_bn": "ব্যবসার ঠিকানা",
            },
            {
                "key": "profile_image",
                "weight": 20,
                "completed": bool(self.profile_image),
                "label_en": "Shop / profile photo",
                "label_bn": "প্রোফাইল / শপের ছবি",
            },
            {
                "key": "documents",
                "weight": 20,
                "completed": has_docs,
                "label_en": "Verification document (KYC)",
                "label_bn": "ভেরিফিকেশন ডকুমেন্ট (KYC)",
            },
        ]
        pct = sum(item["weight"] for item in checks if item["completed"])
        done_count = sum(1 for item in checks if item["completed"])
        return {
            "percentage": pct,
            "completed_count": done_count,
            "total_count": len(checks),
            "is_complete": pct == 100,
            "checklist": checks,
        }

    def __str__(self):
        return f"{self.shop_name} ({self.seller_status})"


class SellerDocument(UUIDModel):
    """Private verification document references (seller_documents table)."""

    class DocumentType(models.TextChoices):
        NID = "NID", "National ID"
        TRADE_LICENSE = "TRADE_LICENSE", "Trade License"
        DRUG_LICENSE = "DRUG_LICENSE", "Drug License"
        TIN = "TIN", "TIN Certificate"
        OTHER = "OTHER", "Other"

    class Status(models.TextChoices):
        PENDING = "PENDING", "Pending"
        VERIFIED = "VERIFIED", "Verified"
        REJECTED = "REJECTED", "Rejected"

    seller = models.ForeignKey(
        SellerProfile,
        on_delete=models.CASCADE,
        related_name="documents",
    )
    verified_by = models.ForeignKey(
        "accounts.ManagerProfile",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="verified_seller_documents",
    )
    document_type = models.CharField(max_length=40, choices=DocumentType.choices)
    private_file_key = models.TextField()
    document_number_masked = models.CharField(max_length=80, blank=True, default="")
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.PENDING,
        db_index=True,
    )
    uploaded_at = models.DateTimeField(auto_now_add=True)
    verified_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "seller_documents"
        ordering = ["-uploaded_at"]

    def __str__(self):
        return f"{self.seller.shop_name} - {self.document_type} ({self.status})"


class SellerVerification(UUIDModel):
    """Seller verification workflow records (seller_verifications table)."""

    class Status(models.TextChoices):
        PENDING = "PENDING", "Pending"
        APPROVED = "APPROVED", "Approved"
        REJECTED = "REJECTED", "Rejected"

    seller = models.ForeignKey(
        SellerProfile,
        on_delete=models.CASCADE,
        related_name="verifications",
    )
    reviewed_by = models.ForeignKey(
        "accounts.ManagerProfile",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="reviewed_seller_verifications",
    )
    verification_type = models.CharField(max_length=40)
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.PENDING,
        db_index=True,
    )
    review_notes = models.TextField(blank=True, default="")
    submitted_at = models.DateTimeField(auto_now_add=True)
    reviewed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "seller_verifications"
        ordering = ["-submitted_at"]

    def __str__(self):
        return f"{self.seller.shop_name} - {self.verification_type} ({self.status})"


class SellerStatusHistory(UUIDModel):
    """Audit history of seller status transitions (seller_status_history table)."""

    seller = models.ForeignKey(
        SellerProfile,
        on_delete=models.CASCADE,
        related_name="status_history",
    )
    changed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="seller_status_changes",
    )
    old_status = models.CharField(max_length=30, blank=True, default="")
    new_status = models.CharField(max_length=30)
    reason = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "seller_status_history"
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.seller.shop_name}: {self.old_status or 'NEW'} -> {self.new_status}"


class SellerWarning(UUIDModel):
    """Persistent log of remarks and warnings issued to a seller/user."""

    class WarningType(models.TextChoices):
        REMARK = "REMARK", "Remark"
        WARNING = "WARNING", "Warning"

    seller = models.ForeignKey(
        SellerProfile,
        on_delete=models.CASCADE,
        related_name="warnings",
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="received_warnings",
    )
    issued_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="issued_seller_warnings",
    )
    warning_type = models.CharField(
        max_length=20,
        choices=WarningType.choices,
        default=WarningType.WARNING,
        db_index=True,
    )
    message = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "seller_warnings"
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["seller", "created_at"], name="idx_seller_warn_created"),
            models.Index(fields=["user", "warning_type"], name="idx_user_warn_type"),
        ]

    def __str__(self):
        return f"{self.warning_type} -> {self.seller.shop_name} ({self.user.email})"
