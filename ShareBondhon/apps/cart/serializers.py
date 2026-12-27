from decimal import Decimal

from rest_framework import serializers

from apps.cart.models import Cart, CartItem
from apps.products.models import Product


class CartItemSerializer(serializers.ModelSerializer):
    product_title = serializers.CharField(source="product.title", read_only=True)
    unit_price = serializers.DecimalField(
        source="product.price", max_digits=12, decimal_places=2, read_only=True
    )
    seller_id = serializers.UUIDField(source="product.seller_id", read_only=True)
    shop_name = serializers.CharField(source="product.seller.shop_name", read_only=True)
    available_quantity = serializers.IntegerField(
        source="product.inventory.available_quantity", read_only=True, default=0
    )
    line_total = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    product_image = serializers.SerializerMethodField()

    class Meta:
        model = CartItem
        fields = [
            "id",
            "product",
            "product_title",
            "product_image",
            "seller_id",
            "shop_name",
            "unit_price",
            "quantity",
            "available_quantity",
            "line_total",
            "added_at",
        ]
        read_only_fields = ["id", "added_at", "line_total", "product_image"]

    def get_product_image(self, obj) -> str | None:
        imgs = obj.product.images.all()
        chosen = (
            imgs.filter(is_primary=True, is_approved=True).first()
            or imgs.filter(is_approved=True).first()
            or imgs.filter(is_primary=True).first()
            or imgs.first()
        )
        if not chosen or not chosen.image_file:
            return None
        request = self.context.get("request")
        url = chosen.image_file.url
        return request.build_absolute_uri(url) if request else url

    def validate(self, attrs):
        product = attrs.get("product") or getattr(self.instance, "product", None)
        quantity = attrs.get("quantity", getattr(self.instance, "quantity", 1))
        if product and product.status != Product.Status.PUBLISHED:
            raise serializers.ValidationError({"product": "Only published products can be added to cart."})
        if quantity <= 0:
            raise serializers.ValidationError({"quantity": "Quantity must be greater than zero."})
        if product and hasattr(product, "inventory") and product.inventory.available_quantity < quantity:
            raise serializers.ValidationError(
                {"quantity": f"Only {product.inventory.available_quantity} unit(s) available."}
            )
        return attrs


class CartSerializer(serializers.ModelSerializer):
    items = CartItemSerializer(many=True, read_only=True)
    subtotal = serializers.SerializerMethodField()
    total_items = serializers.SerializerMethodField()

    class Meta:
        model = Cart
        fields = ["id", "items", "total_items", "subtotal", "updated_at"]

    def get_subtotal(self, obj) -> Decimal:
        return sum((item.line_total for item in obj.items.all()), Decimal("0.00"))

    def get_total_items(self, obj) -> int:
        return sum(item.quantity for item in obj.items.all())
