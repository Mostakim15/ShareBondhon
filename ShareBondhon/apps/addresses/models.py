"""Address model aligned with the ShareBondhon ERD (addresses table)."""

from django.conf import settings
from django.db import models

from core.models import UUIDModel


class Address(UUIDModel):
    """Reusable address for customers (delivery) and sellers (pickup/business)."""

    class AddressType(models.TextChoices):
        HOME = "HOME", "Home"
        OFFICE = "OFFICE", "Office"
        PICKUP = "PICKUP", "Pickup"
        BUSINESS = "BUSINESS", "Business"
        OTHER = "OTHER", "Other"

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="addresses",
    )
    full_name = models.CharField(max_length=200)
    phone = models.CharField(max_length=20)
    division = models.CharField(max_length=100, blank=True, default="")
    district = models.CharField(max_length=100)
    upazila = models.CharField(max_length=100, blank=True, default="")
    area = models.CharField(max_length=150, blank=True, default="")
    street_address = models.TextField()
    postal_code = models.CharField(max_length=20, blank=True, default="")
    address_type = models.CharField(
        max_length=20,
        choices=AddressType.choices,
        default=AddressType.HOME,
    )
    is_default = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "addresses"
        ordering = ["-is_default", "-created_at"]

    def __str__(self):
        return f"{self.full_name} - {self.district} ({self.address_type})"

    def to_snapshot(self) -> dict:
        """Return an immutable JSON-serializable snapshot for orders/shipments."""
        return {
            "id": str(self.id),
            "full_name": self.full_name,
            "phone": self.phone,
            "division": self.division,
            "district": self.district,
            "upazila": self.upazila,
            "area": self.area,
            "street_address": self.street_address,
            "postal_code": self.postal_code,
            "address_type": self.address_type,
        }
