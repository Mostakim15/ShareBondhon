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
