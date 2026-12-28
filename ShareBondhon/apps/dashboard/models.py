from django.conf import settings
from django.db import models

from core.models import UUIDModel


class OfferBanner(UUIDModel):
    """Manager-controlled compact offer, notice, and advertisement banners shown on All Products."""

    class BannerType(models.TextChoices):
        OFFER = "OFFER", "Offer"
        NOTICE = "NOTICE", "Notice"
        AD = "AD", "Advertisement"

    class TargetType(models.TextChoices):
        CATEGORY = "CATEGORY", "Category"
        PRODUCT = "PRODUCT", "Product"
        DONATION = "DONATION", "Donation Page"
        HELP = "HELP", "Help Page"
        CUSTOM_URL = "CUSTOM_URL", "Custom URL"

    class Theme(models.TextChoices):
        TEAL = "TEAL", "Deep Teal"
        ORANGE = "ORANGE", "Warm Orange"
        BLUE = "BLUE", "Sky Blue"
        PURPLE = "PURPLE", "Lavender Purple"
        GREEN = "GREEN", "Fresh Green"

    title = models.CharField(max_length=120)
    subtitle = models.CharField(max_length=220, blank=True, default="")
    badge_text = models.CharField(max_length=40, blank=True, default="")
    banner_type = models.CharField(
        max_length=16, choices=BannerType.choices, default=BannerType.OFFER, db_index=True
    )
    target_type = models.CharField(
        max_length=20, choices=TargetType.choices, default=TargetType.CATEGORY
    )
    target_value = models.CharField(max_length=255, blank=True, default="ALL")
    bg_theme = models.CharField(max_length=16, choices=Theme.choices, default=Theme.TEAL)
    image = models.FileField(upload_to="offer_banners/", null=True, blank=True)
    is_active = models.BooleanField(default=True, db_index=True)
    display_order = models.PositiveIntegerField(default=0)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="created_offer_banners",
    )
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "offer_banners"
        ordering = ["display_order", "-created_at"]

    def __str__(self):
        return f"[{self.banner_type}] {self.title}"


class Donation(UUIDModel):
    """Money donations (with purpose + message) and bulk/product donations (with required pickup address)."""

    class DonationType(models.TextChoices):
        MONEY = "MONEY", "Money Donation"
        PRODUCT = "PRODUCT", "Product / Bulk Donation"

    class Purpose(models.TextChoices):
        MEDICINE_FUND = "MEDICINE_FUND", "Medicine Support Fund"
        EDUCATION_BOOKS = "EDUCATION_BOOKS", "Books & Education"
        WINTER_CLOTHES = "WINTER_CLOTHES", "Clothing & Winter Relief"
        EMERGENCY_RELIEF = "EMERGENCY_RELIEF", "Emergency Relief"
        GENERAL_WELFARE = "GENERAL_WELFARE", "General Social Welfare"

    class Status(models.TextChoices):
        PENDING = "PENDING", "Pending"
        CONFIRMED = "CONFIRMED", "Confirmed"
        RECEIVED = "RECEIVED", "Received"
        DISTRIBUTED = "DISTRIBUTED", "Distributed"
        CANCELLED = "CANCELLED", "Cancelled"

    reference_code = models.CharField(max_length=40, unique=True)
    donor_user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="donations",
    )
    donation_type = models.CharField(
        max_length=20, choices=DonationType.choices, default=DonationType.PRODUCT, db_index=True
    )
    donor_name = models.CharField(max_length=150)
    phone = models.CharField(max_length=20)
    message = models.TextField(blank=True, default="")

    # Money donation fields
    amount = models.DecimalField(max_digits=12, decimal_places=2, default=0)
    purpose = models.CharField(
        max_length=40, choices=Purpose.choices, default=Purpose.GENERAL_WELFARE
    )
    payment_method = models.CharField(max_length=30, blank=True, default="")
    transaction_ref = models.CharField(max_length=100, blank=True, default="")

    # Product / bulk donation fields
    item_category = models.CharField(max_length=40, blank=True, default="")
    item_title = models.CharField(max_length=200, blank=True, default="")
    quantity = models.PositiveIntegerField(default=1)
    condition = models.CharField(max_length=20, blank=True, default="GOOD")
    pickup_address = models.TextField(blank=True, default="")

    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.PENDING, db_index=True
    )
    manager_note = models.TextField(blank=True, default="")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "donations"
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.reference_code} ({self.donation_type} - {self.status})"


class DonationAccount(UUIDModel):
    """Manager-configured receiving accounts shown to donors for manual donations (bKash/Nagad/Bank/Cash)."""

    class Method(models.TextChoices):
        BKASH = "BKASH", "bKash"
        NAGAD = "NAGAD", "Nagad"
        BANK = "BANK", "Bank Transfer"
        CASH = "CASH", "Cash / Handover"

    method = models.CharField(max_length=20, choices=Method.choices, db_index=True)
    account_title = models.CharField(max_length=150)
    account_number = models.CharField(max_length=100, blank=True, default="")
    account_type = models.CharField(max_length=40, blank=True, default="Personal")
    bank_name = models.CharField(max_length=120, blank=True, default="")
    branch_name = models.CharField(max_length=120, blank=True, default="")
    routing_number = models.CharField(max_length=60, blank=True, default="")
    instructions = models.TextField(blank=True, default="")
    is_active = models.BooleanField(default=True, db_index=True)
    display_order = models.PositiveIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        db_table = "donation_accounts"
        ordering = ["display_order", "method", "-created_at"]

    def __str__(self):
        return f"{self.method} — {self.account_title} ({self.account_number})"
