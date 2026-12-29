from decimal import Decimal

from rest_framework import serializers

from apps.orders.models import Order, OrderItem, OrderStatusHistory, SellerOrder


class OrderItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = OrderItem
        fields = [
            "id",
            "product",
            "product_title",
            "unit_price",
            "quantity",
            "subtotal",
            "product_snapshot",
        ]
        read_only_fields = fields


class OrderShipmentTrackingEventSerializer(serializers.Serializer):
    id = serializers.UUIDField(read_only=True)
    status = serializers.CharField(read_only=True)
    location = serializers.CharField(read_only=True)
    description = serializers.CharField(read_only=True)
    event_time = serializers.DateTimeField(read_only=True)


class OrderShipmentSerializer(serializers.Serializer):
    id = serializers.UUIDField(read_only=True)
    courier_name = serializers.CharField(source="courier.name", read_only=True)
    tracking_number = serializers.CharField(read_only=True)
    tracking_url = serializers.SerializerMethodField()
    shipment_status = serializers.CharField(read_only=True)
    delivery_charge = serializers.DecimalField(max_digits=12, decimal_places=2, read_only=True)
    booked_at = serializers.DateTimeField(read_only=True)
    delivered_at = serializers.DateTimeField(read_only=True)
    tracking_events = OrderShipmentTrackingEventSerializer(many=True, read_only=True)

    def get_tracking_url(self, obj) -> str:
        tmpl = (getattr(obj.courier, "tracking_url_template", "") or "").strip()
        if tmpl and obj.tracking_number:
            return tmpl.replace("{tracking_number}", obj.tracking_number)
        return ""


class SellerOrderSerializer(serializers.ModelSerializer):
    shop_name = serializers.CharField(source="seller.shop_name", read_only=True)
    order_number = serializers.CharField(source="order.order_number", read_only=True)
    items = OrderItemSerializer(many=True, read_only=True)
    shipments = OrderShipmentSerializer(many=True, read_only=True)

    class Meta:
        model = SellerOrder
        fields = [
            "id",
            "order",
            "order_number",
            "seller",
            "shop_name",
            "subtotal",
            "shipping_charge",
            "commission_amount",
            "seller_earning",
            "status",
            "items",
            "shipments",
            "created_at",
        ]
        read_only_fields = fields


class OrderStatusHistorySerializer(serializers.ModelSerializer):
    class Meta:
        model = OrderStatusHistory
        fields = ["id", "old_status", "new_status", "note", "created_at"]
        read_only_fields = fields


class OrderSerializer(serializers.ModelSerializer):
    seller_orders = SellerOrderSerializer(many=True, read_only=True)
    status_history = OrderStatusHistorySerializer(many=True, read_only=True)

    class Meta:
        model = Order
        fields = [
            "id",
            "order_number",
            "subtotal",
            "shipping_total",
            "discount_total",
            "grand_total",
            "order_status",
            "payment_status",
            "shipping_address_snapshot",
            "seller_orders",
            "status_history",
            "created_at",
            "updated_at",
        ]
        read_only_fields = fields


class CheckoutSerializer(serializers.Serializer):
    address_id = serializers.UUIDField()
    shipping_zone = serializers.ChoiceField(
        choices=["INSIDE_DHAKA", "OUTSIDE_DHAKA"],
        required=False,
        allow_blank=True,
        default="",
    )
    shipping_per_seller = serializers.DecimalField(
        max_digits=12, decimal_places=2, required=False, default=Decimal("0.00"), min_value=Decimal("0.00")
    )


class CancelOrderSerializer(serializers.Serializer):
    reason = serializers.CharField(max_length=500, required=False, allow_blank=True, default="")
