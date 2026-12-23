from rest_framework import serializers

from apps.payments.models import Payment, PaymentTransaction, Refund


class PaymentTransactionSerializer(serializers.ModelSerializer):
    class Meta:
        model = PaymentTransaction
        fields = [
            "id",
            "provider_transaction_id",
            "transaction_type",
            "amount",
            "status",
            "created_at",
        ]
        read_only_fields = fields


class PaymentSerializer(serializers.ModelSerializer):
    transactions = PaymentTransactionSerializer(many=True, read_only=True)

    class Meta:
        model = Payment
        fields = [
            "id",
            "order",
            "payment_method",
            "amount",
            "status",
            "paid_at",
            "transactions",
            "created_at",
        ]
        read_only_fields = ["id", "amount", "status", "paid_at", "transactions", "created_at"]


class PaymentVerifySerializer(serializers.Serializer):
    payment_id = serializers.UUIDField()
    provider_transaction_id = serializers.CharField(max_length=150)


class RefundSerializer(serializers.ModelSerializer):
    class Meta:
        model = Refund
        fields = ["id", "payment", "order", "amount", "reason", "status", "created_at"]
        read_only_fields = ["id", "order", "status", "created_at"]
