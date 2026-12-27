from rest_framework import serializers

from apps.shipping.models import CourierService, Shipment, ShipmentTracking, ShippingRate


class ShippingRateSerializer(serializers.ModelSerializer):
    updated_by_email = serializers.EmailField(source="updated_by.email", read_only=True, default=None)

    class Meta:
        model = ShippingRate
        fields = ["id", "zone", "label_en", "label_bn", "charge", "updated_by_email", "updated_at"]
        read_only_fields = ["id", "zone", "updated_by_email", "updated_at"]


class CourierServiceSerializer(serializers.ModelSerializer):
    class Meta:
        model = CourierService
        fields = ["id", "name", "slug", "website", "tracking_url_template", "is_active"]


class ShipmentTrackingSerializer(serializers.ModelSerializer):
    class Meta:
        model = ShipmentTracking
        fields = ["id", "status", "location", "description", "event_time"]


class ShipmentSerializer(serializers.ModelSerializer):
    courier_name = serializers.CharField(source="courier.name", read_only=True)
    tracking_events = ShipmentTrackingSerializer(many=True, read_only=True)

    class Meta:
        model = Shipment
        fields = [
            "id",
            "seller_order",
            "courier",
            "courier_name",
            "tracking_number",
            "pickup_address_snapshot",
            "drop_address_snapshot",
            "delivery_charge",
            "shipment_status",
            "booked_at",
            "delivered_at",
            "tracking_events",
        ]
        read_only_fields = ["id", "courier_name", "booked_at", "delivered_at", "tracking_events"]
