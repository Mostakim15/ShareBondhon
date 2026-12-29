"""Category-specific OneToOne detail models: Medicine, Book, and Clothing."""

from django.db import models
from django.db.models import F, Q

from apps.products.models.product import Product
from core.models import UUIDModel


class MedicineDetails(UUIDModel):
    """Safety & compliance metadata for medicine listings (medicine_details table)."""

    product = models.OneToOneField(
        Product,
        on_delete=models.CASCADE,
        related_name="medicine_details",
    )
    generic_name = models.CharField(max_length=200)
    manufacturer = models.CharField(max_length=200)
    batch_number = models.CharField(max_length=100)
    manufacturing_date = models.DateField(null=True, blank=True)
    expiry_date = models.DateField()
    storage_instruction = models.TextField(blank=True, default="")
    dosage_form = models.CharField(max_length=100, blank=True, default="")
    strength = models.CharField(max_length=100, blank=True, default="")
    units_per_strip = models.PositiveSmallIntegerField(null=True, blank=True)
    unit_price = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    strip_price = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    prescription_required = models.BooleanField(default=False)

    class Meta:
        db_table = "medicine_details"
        constraints = [
            models.CheckConstraint(
                condition=Q(manufacturing_date__isnull=True) | Q(expiry_date__gt=F("manufacturing_date")),
                name="chk_medicine_expiry_after_mfg",
            ),
        ]

    def __str__(self):
        return f"Medicine: {self.generic_name} ({self.batch_number})"


class BookDetails(UUIDModel):
    """Metadata for book listings (book_details table)."""

    product = models.OneToOneField(
        Product,
        on_delete=models.CASCADE,
        related_name="book_details",
    )
    author = models.CharField(max_length=200)
    publisher = models.CharField(max_length=200, blank=True, default="")
    isbn = models.CharField(max_length=30, blank=True, default="")
    edition = models.CharField(max_length=80, blank=True, default="")
    publication_year = models.SmallIntegerField(null=True, blank=True)
    language = models.CharField(max_length=80, blank=True, default="")
    pages = models.IntegerField(null=True, blank=True)

    class Meta:
        db_table = "book_details"
        constraints = [
            models.CheckConstraint(
                condition=Q(pages__isnull=True) | Q(pages__gt=0),
                name="chk_book_pages_positive",
            ),
        ]

    def __str__(self):
        return f"Book: {self.product.title} by {self.author}"


class ClothingDetails(UUIDModel):
    """Metadata for clothing listings (cloth_details table)."""

    product = models.OneToOneField(
        Product,
        on_delete=models.CASCADE,
        related_name="clothing_details",
    )
    size = models.CharField(max_length=50, blank=True, default="")
    color = models.CharField(max_length=80, blank=True, default="")
    material = models.CharField(max_length=120, blank=True, default="")
    gender = models.CharField(max_length=30, blank=True, default="")
    age_group = models.CharField(max_length=40, blank=True, default="")
    fit_type = models.CharField(max_length=80, blank=True, default="")

    class Meta:
        db_table = "cloth_details"

    def __str__(self):
        return f"Clothing: {self.product.title} ({self.size or 'N/A'})"
