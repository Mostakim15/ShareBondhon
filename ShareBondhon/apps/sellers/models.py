"""Seller models aligned with the ShareBondhon ERD."""

from django.conf import settings
from django.db import models

from core.models import UUIDModel


class SellerProfile(UUIDModel):
    """Seller shop profile mapped to seller_profiles table."""

    class SellerTier(models.TextChoices):
        PRIMARY = "PRIMARY", "Primary (Individual)"
        BUSINESS = "BUSINESS", "Business (Shop / Pharmacy)"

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
    seller_tier = models.CharField(
        max_length=20,
        choices=SellerTier.choices,
        default=SellerTier.PRIMARY,
        db_index=True,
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
    # Primary KYC (required for BOTH Primary & Business sellers)
    nid_number = models.CharField(max_length=32, blank=True, default="")
    verified_phone = models.CharField(max_length=20, blank=True, default="")
    nid_front_image = models.FileField(
        upload_to="sellers/kyc/nid/",
        null=True,
        blank=True,
    )
    nid_back_image = models.FileField(
        upload_to="sellers/kyc/nid/",
        null=True,
        blank=True,
    )
    # Business KYC (only required for BUSINESS sellers)
    trade_license_number = models.CharField(max_length=80, blank=True, default="")
    trade_license_file = models.FileField(
        upload_to="sellers/kyc/business/",
        null=True,
        blank=True,
    )
    tin_number = models.CharField(max_length=40, blank=True, default="")
    tin_certificate_file = models.FileField(
        upload_to="sellers/kyc/business/",
        null=True,
        blank=True,
    )
    drug_license_number = models.CharField(max_length=80, blank=True, default="")
    drug_license_file = models.FileField(
        upload_to="sellers/kyc/business/",
        null=True,
        blank=True,
    )
    bank_or_mfs_account_name = models.CharField(max_length=120, blank=True, default="")
    kyc_submitted_at = models.DateTimeField(null=True, blank=True)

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

    @property
    def is_business_tier(self) -> bool:
        return self.seller_tier == self.SellerTier.BUSINESS or self.business_type in (
            self.BusinessType.SHOP,
            self.BusinessType.PHARMACY,
            self.BusinessType.ORGANIZATION,
        )

    def get_kyc_missing_items(self) -> list[dict]:
        """Return list of required KYC fields missing before review submission."""
        missing = []
        if not self.business_address_id:
            missing.append({"key": "business_address", "label_en": "Pickup address", "label_bn": "পিকআপ ঠিকানা"})
        if not (self.nid_number or "").strip():
            missing.append({"key": "nid_number", "label_en": "NID number", "label_bn": "NID নম্বর"})
        if not (self.verified_phone or "").strip():
            missing.append({"key": "verified_phone", "label_en": "NID-verified phone number", "label_bn": "NID ভেরিফায়েড ফোন নম্বর"})
        if not self.nid_front_image:
            missing.append({"key": "nid_front_image", "label_en": "NID front photo", "label_bn": "NID সামনের ছবি"})
        if not self.nid_back_image:
            missing.append({"key": "nid_back_image", "label_en": "NID back photo", "label_bn": "NID পেছনের ছবি"})

        if self.is_business_tier:
            if not (self.trade_license_number or "").strip():
                missing.append({"key": "trade_license_number", "label_en": "Trade license number", "label_bn": "ট্রেড লাইসেন্স নম্বর"})
            if not self.trade_license_file:
                missing.append({"key": "trade_license_file", "label_en": "Trade license document", "label_bn": "ট্রেড লাইসেন্স ফাইল/ছবি"})
            if self.business_type == self.BusinessType.PHARMACY:
                if not (self.drug_license_number or "").strip():
                    missing.append({"key": "drug_license_number", "label_en": "Drug license number", "label_bn": "ড্রাগ লাইসেন্স নম্বর"})
                if not self.drug_license_file:
                    missing.append({"key": "drug_license_file", "label_en": "Drug license document", "label_bn": "ড্রাগ লাইসেন্স ফাইল/ছবি"})
        return missing

    def get_profile_completion(self) -> dict:
        """Compute tier-aware seller profile & KYC completion percentage (0..100)."""
        if self.is_business_tier:
            checks = [
                {
                    "key": "shop_basics",
                    "weight": 10,
                    "completed": bool((self.shop_name or "").strip()),
                    "label_en": "Shop name",
                    "label_bn": "দোকানের নাম",
                },
                {
                    "key": "business_address",
                    "weight": 15,
                    "completed": bool(self.business_address_id),
                    "label_en": "Pickup / shop address",
                    "label_bn": "দোকান / পিকআপ ঠিকানা",
                },
                {
                    "key": "profile_image",
                    "weight": 10,
                    "completed": bool(self.profile_image),
                    "label_en": "Shop logo / photo",
                    "label_bn": "দোকানের ছবি / লোগো",
                },
                {
                    "key": "nid_info",
                    "weight": 15,
                    "completed": bool((self.nid_number or "").strip() and (self.verified_phone or "").strip()),
                    "label_en": "NID number & verified phone",
                    "label_bn": "NID নম্বর ও ভেরিফায়েড ফোন",
                },
                {
                    "key": "nid_photos",
                    "weight": 15,
                    "completed": bool(self.nid_front_image and self.nid_back_image),
                    "label_en": "NID front & back photos",
                    "label_bn": "NID সামনে ও পেছনের ছবি",
                },
                {
                    "key": "trade_license",
                    "weight": 20,
                    "completed": bool((self.trade_license_number or "").strip() and self.trade_license_file),
                    "label_en": "Trade license number & file",
                    "label_bn": "ট্রেড লাইসেন্স নম্বর ও ফাইল",
                },
                {
                    "key": "secondary_license",
                    "weight": 15,
                    "completed": (
                        bool((self.drug_license_number or "").strip() and self.drug_license_file)
                        if self.business_type == self.BusinessType.PHARMACY
                        else bool((self.tin_number or "").strip() or self.tin_certificate_file)
                    ),
                    "label_en": (
                        "Drug license number & file"
                        if self.business_type == self.BusinessType.PHARMACY
                        else "TIN number or certificate"
                    ),
                    "label_bn": (
                        "ড্রাগ লাইসেন্স নম্বর ও ফাইল"
                        if self.business_type == self.BusinessType.PHARMACY
                        else "TIN নম্বর বা সার্টিফিকেট"
                    ),
                },
            ]
        else:
            # Lightweight Primary Seller KYC (for everyday users selling personal/home items)
            checks = [
                {
                    "key": "shop_name",
                    "weight": 10,
                    "completed": bool((self.shop_name or "").strip()),
                    "label_en": "Seller display name",
                    "label_bn": "বিক্রেতার নাম",
                },
                {
                    "key": "business_address",
                    "weight": 20,
                    "completed": bool(self.business_address_id),
                    "label_en": "Pickup address",
                    "label_bn": "পিকআপ ঠিকানা",
                },
                {
                    "key": "nid_number",
                    "weight": 15,
                    "completed": bool((self.nid_number or "").strip()),
                    "label_en": "NID number",
                    "label_bn": "NID নম্বর",
                },
                {
                    "key": "verified_phone",
                    "weight": 15,
                    "completed": bool((self.verified_phone or "").strip()),
                    "label_en": "NID-verified phone number",
                    "label_bn": "NID ভেরিফায়েড ফোন নম্বর",
                },
                {
                    "key": "nid_front_image",
                    "weight": 20,
                    "completed": bool(self.nid_front_image),
                    "label_en": "NID front photo",
                    "label_bn": "NID সামনের ছবি",
                },
                {
                    "key": "nid_back_image",
                    "weight": 20,
                    "completed": bool(self.nid_back_image),
                    "label_en": "NID back photo",
                    "label_bn": "NID পেছনের ছবি",
                },
            ]
        pct = sum(item["weight"] for item in checks if item["completed"])
        done_count = sum(1 for item in checks if item["completed"])
        return {
            "percentage": pct,
            "completed_count": done_count,
            "total_count": len(checks),
            "is_complete": pct == 100,
            "tier": self.SellerTier.BUSINESS if self.is_business_tier else self.SellerTier.PRIMARY,
            "checklist": checks,
        }

    def __str__(self):
        return f"{self.shop_name} ({self.seller_status})"


class SellerDocument(UUIDModel):
    """Private verification document references (seller_documents table)."""

    class DocumentType(models.TextChoices):
        NID = "NID", "National ID"
        NID_FRONT = "NID_FRONT", "NID Front Photo"
        NID_BACK = "NID_BACK", "NID Back Photo"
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
    file = models.FileField(upload_to="sellers/kyc/docs/", null=True, blank=True)
    private_file_key = models.TextField(blank=True, default="")
    document_number_masked = models.CharField(max_length=80, blank=True, default="")
    rejection_reason = models.TextField(blank=True, default="")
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
