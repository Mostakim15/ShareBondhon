from rest_framework import serializers

from apps.commissions.models import CommissionRate, CommissionTransaction


class CommissionRateSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source="category.name", read_only=True, default="GLOBAL")

    class Meta:
        model = CommissionRate
        fields = [
            "id",
            "category",
            "category_name",
            "rate",
            "effective_from",
            "effective_until",
            "is_active",
        ]
        read_only_fields = ["id", "category_name"]

    def validate_rate(self, value):
        if value < 0 or value > 100:
            raise serializers.ValidationError("Commission rate must be between 0 and 100.")
        return value

    def validate(self, attrs):
        start = attrs.get("effective_from")
        end = attrs.get("effective_until")
        if start and end and end <= start:
            raise serializers.ValidationError(
                {"effective_until": "effective_until must be after effective_from."}
            )
        return attrs


class CommissionTransactionSerializer(serializers.ModelSerializer):
    shop_name = serializers.CharField(source="seller.shop_name", read_only=True)

    class Meta:
        model = CommissionTransaction
        fields = [
            "id",
            "order_item",
            "seller",
            "shop_name",
            "rate_snapshot",
            "sale_amount",
            "commission_amount",
            "seller_earning",
            "transaction_type",
            "status",
            "created_at",
        ]
        read_only_fields = fields
