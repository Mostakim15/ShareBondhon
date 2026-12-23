from rest_framework import serializers

from apps.inventory.models import Inventory, StockMovement


class InventorySerializer(serializers.ModelSerializer):
    product_id = serializers.UUIDField(source="product.id", read_only=True)
    product_title = serializers.CharField(source="product.title", read_only=True)
    is_low_stock = serializers.BooleanField(read_only=True)

    class Meta:
        model = Inventory
        fields = [
            "id",
            "product_id",
            "product_title",
            "available_quantity",
            "reserved_quantity",
            "sold_quantity",
            "low_stock_threshold",
            "is_low_stock",
            "updated_at",
        ]
        read_only_fields = fields


class StockMovementSerializer(serializers.ModelSerializer):
    product_id = serializers.UUIDField(source="inventory.product_id", read_only=True)

    class Meta:
        model = StockMovement
        fields = [
            "id",
            "product_id",
            "movement_type",
            "quantity_delta",
            "note",
            "reference_id",
            "created_at",
        ]
        read_only_fields = fields


class StockAdjustSerializer(serializers.Serializer):
    product_id = serializers.UUIDField()
    quantity_delta = serializers.IntegerField()
    note = serializers.CharField(max_length=500, required=False, allow_blank=True, default="")
