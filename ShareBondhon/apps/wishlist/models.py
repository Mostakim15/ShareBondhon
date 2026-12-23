from django.db import models

from core.models import UUIDModel


class Wishlist(UUIDModel):
    customer = models.ForeignKey(
        "accounts.CustomerProfile",
        on_delete=models.CASCADE,
        related_name="wishlists",
    )
    name = models.CharField(max_length=100, default="My Wishlist")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "wishlists"
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.name} ({self.customer.full_name})"


class WishlistItem(UUIDModel):
    wishlist = models.ForeignKey(Wishlist, on_delete=models.CASCADE, related_name="items")
    product = models.ForeignKey(
        "products.Product",
        on_delete=models.CASCADE,
        related_name="wishlist_items",
    )
    added_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "wishlist_items"
        ordering = ["-added_at"]
        constraints = [
            models.UniqueConstraint(fields=["wishlist", "product"], name="uniq_wishlist_product"),
        ]
