"""Core Product and ProductImage models aligned with the ShareBondhon ERD."""

from decimal import Decimal

from django.db import models
from django.db.models import Q

from core.models import BaseModel, UUIDModel


class Product(BaseModel):
    """Marketplace product listing (products table)."""

    class Condition(models.TextChoices):
        NEW = "NEW", "New"
        LIKE_NEW = "LIKE_NEW", "Like New"
        GOOD = "GOOD", "Good"
        FAIR = "FAIR", "Fair"
        USED = "USED", "Used"

    class Status(models.TextChoices):
        DRAFT = "DRAFT", "Draft"
        PENDING_REVIEW = "PENDING_REVIEW", "Pending Review"
        PUBLISHED = "PUBLISHED", "Published"
        REJECTED = "REJECTED", "Rejected"
        ARCHIVED = "ARCHIVED", "Archived"

    seller = models.ForeignKey(
        "sellers.SellerProfile",
        on_delete=models.CASCADE,
        related_name="products",
    )
    subcategory = models.ForeignKey(
        "categories.SubCategory",
        on_delete=models.PROTECT,
        related_name="products",
    )
    title = models.CharField(max_length=250)
    slug = models.SlugField(max_length=280)
    description = models.TextField()
    brand = models.CharField(max_length=150, blank=True, default="")
    condition = models.CharField(max_length=20, choices=Condition.choices)
    price = models.DecimalField(max_digits=12, decimal_places=2)
    original_price = models.DecimalField(
        max_digits=12, decimal_places=2, null=True, blank=True
    )
    is_free = models.BooleanField(default=False, db_index=True)
    status = models.CharField(
        max_length=30,
        choices=Status.choices,
        default=Status.DRAFT,
        db_index=True,
    )
    published_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        db_table = "products"
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(fields=["seller", "slug"], name="uniq_product_seller_slug"),
            models.CheckConstraint(condition=Q(price__gte=Decimal("0.00")), name="chk_product_price_non_neg"),
        ]
        indexes = [
            models.Index(fields=["seller", "status"], name="idx_products_seller_status"),
            models.Index(fields=["subcategory", "status"], name="idx_products_subcat_status"),
            models.Index(fields=["created_at"], name="idx_products_created_at"),
        ]

    @property
    def discount_percent(self) -> int:
        if self.is_free or (self.price is not None and self.price == Decimal("0.00")):
            return 100
        if self.original_price and self.original_price > self.price and self.price >= Decimal("0.00"):
            return int(round(((self.original_price - self.price) / self.original_price) * 100))
        return 0

    def __str__(self):
        return f"{self.title} ({self.status})"


class ProductImage(UUIDModel):
    """Product gallery image reference & file upload (product_images table)."""

    class AngleType(models.TextChoices):
        FRONT = "FRONT", "Front View"
        BACK = "BACK", "Back View"
        SIDE = "SIDE", "Side / Spine / Pages"
        DETAIL = "DETAIL", "Close-up / Expiry / Label"

    product = models.ForeignKey(
        Product,
        on_delete=models.CASCADE,
        related_name="images",
    )
    image_file = models.FileField(upload_to="products/%Y/%m/", null=True, blank=True)
    image_key = models.TextField(blank=True, default="")
    angle_type = models.CharField(
        max_length=20,
        choices=AngleType.choices,
        default=AngleType.FRONT,
    )
    alt_text = models.CharField(max_length=250, blank=True, default="")
    is_primary = models.BooleanField(default=False)
    is_approved = models.BooleanField(default=False, db_index=True)
    file_size = models.PositiveIntegerField(default=0)
    display_order = models.IntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "product_images"
        ordering = ["display_order", "created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["product", "display_order"],
                name="uniq_product_image_order",
            ),
            models.CheckConstraint(
                condition=Q(display_order__gte=0),
                name="chk_product_image_order_non_neg",
            ),
        ]

    def __str__(self):
        return f"Image #{self.display_order} for {self.product.title}"
