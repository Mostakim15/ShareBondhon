from django.db import models
from django.db.models import Q

from core.models import BaseModel, UUIDModel


class Cart(BaseModel):
    customer = models.OneToOneField(
        "accounts.CustomerProfile",
        on_delete=models.CASCADE,
        related_name="cart",
    )

    class Meta:
        db_table = "carts"

    def __str__(self):
        return f"Cart for {self.customer.full_name}"


class CartItem(UUIDModel):
    cart = models.ForeignKey(Cart, on_delete=models.CASCADE, related_name="items")
    product = models.ForeignKey(
        "products.Product",
        on_delete=models.CASCADE,
        related_name="cart_items",
    )
    quantity = models.PositiveIntegerField(default=1)
    added_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        db_table = "cart_items"
        ordering = ["-added_at"]
        constraints = [
            models.UniqueConstraint(fields=["cart", "product"], name="uniq_cart_product"),
            models.CheckConstraint(condition=Q(quantity__gt=0), name="chk_cart_item_qty_pos"),
        ]

    @property
    def line_total(self):
        return self.product.price * self.quantity
