from rest_framework import serializers

from apps.wallets.models import FinancialTransaction, SellerPayout, SellerWallet


class SellerWalletSerializer(serializers.ModelSerializer):
    shop_name = serializers.CharField(source="seller.shop_name", read_only=True)

    class Meta:
        model = SellerWallet
        fields = ["id", "shop_name", "available_balance", "pending_balance", "updated_at"]
        read_only_fields = fields


class FinancialTransactionSerializer(serializers.ModelSerializer):
    class Meta:
        model = FinancialTransaction
        fields = [
            "id",
            "transaction_type",
            "amount",
            "balance_after",
            "reference_type",
            "reference_id",
            "status",
            "created_at",
        ]
        read_only_fields = fields


class SellerPayoutSerializer(serializers.ModelSerializer):
    class Meta:
        model = SellerPayout
        fields = [
            "id",
            "payout_number",
            "amount",
            "payment_method",
            "account_reference",
            "status",
            "processed_at",
            "created_at",
        ]
        read_only_fields = ["id", "payout_number", "status", "processed_at", "created_at"]
