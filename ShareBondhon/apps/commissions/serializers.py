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
