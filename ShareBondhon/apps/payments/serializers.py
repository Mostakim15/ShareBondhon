from pathlib import Path

from rest_framework import serializers

from apps.payments.models import Payment, PaymentTransaction, Refund

ALLOWED_EVIDENCE_EXTS = {".jpg", ".jpeg", ".png", ".webp", ".pdf"}
MAX_EVIDENCE_BYTES = 5 * 1024 * 1024  # 5 MB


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


class PaymentTransactionDetailSerializer(serializers.ModelSerializer):
    class Meta:
        model = PaymentTransaction
        fields = [
            "id",
            "provider_transaction_id",
            "transaction_type",
            "amount",
            "status",
            "provider_response",
            "created_at",
        ]
        read_only_fields = fields


class RefundSerializer(serializers.ModelSerializer):
    manager_email = serializers.EmailField(source="manager.user.email", read_only=True, default=None)
    order_number = serializers.CharField(source="order.order_number", read_only=True)
    order_status = serializers.CharField(source="order.order_status", read_only=True)
    payment_method = serializers.CharField(source="payment.payment_method", read_only=True)
    payment_amount = serializers.DecimalField(source="payment.amount", max_digits=12, decimal_places=2, read_only=True)
    customer_name = serializers.SerializerMethodField()
    customer_email = serializers.EmailField(source="order.customer.user.email", read_only=True)
    evidence_url = serializers.SerializerMethodField()

    class Meta:
        model = Refund
        fields = [
            "id",
            "payment",
            "order",
            "order_number",
            "order_status",
            "payment_method",
            "payment_amount",
            "customer_name",
            "customer_email",
            "amount",
            "refund_category",
            "reason",
            "evidence_file",
            "evidence_url",
            "payout_method",
            "payout_account",
            "manager_note",
            "status",
            "manager_email",
            "updated_at",
            "created_at",
        ]
        read_only_fields = [
            "id",
            "order",
            "order_number",
            "order_status",
            "payment_method",
            "payment_amount",
            "customer_name",
            "customer_email",
            "evidence_url",
            "manager_note",
            "status",
            "manager_email",
            "updated_at",
            "created_at",
        ]
        extra_kwargs = {
            "evidence_file": {"write_only": True, "required": False, "allow_null": True},
        }

    def get_customer_name(self, obj) -> str:
        cp = obj.order.customer
        return cp.full_name or cp.user.username or cp.user.email

    def get_evidence_url(self, obj):
        if not obj.evidence_file:
            return None
        request = self.context.get("request")
        url = obj.evidence_file.url
        return request.build_absolute_uri(url) if request else url

    def validate_evidence_file(self, value):
        if not value:
            return value
        ext = Path(value.name).suffix.lower()
        if ext not in ALLOWED_EVIDENCE_EXTS:
            raise serializers.ValidationError("Only JPG, PNG, WEBP, or PDF files are allowed.")
        if value.size > MAX_EVIDENCE_BYTES:
            raise serializers.ValidationError("Evidence file must be 5 MB or smaller.")
        return value


class PaymentSerializer(serializers.ModelSerializer):
    transactions = PaymentTransactionSerializer(many=True, read_only=True)
    order_number = serializers.CharField(source="order.order_number", read_only=True)
    order_status = serializers.CharField(source="order.order_status", read_only=True)
    customer_name = serializers.SerializerMethodField()
    customer_email = serializers.EmailField(source="order.customer.user.email", read_only=True)
    customer_user_id = serializers.UUIDField(source="order.customer.user_id", read_only=True)

    class Meta:
        model = Payment
        fields = [
            "id",
            "order",
            "order_number",
            "order_status",
            "customer_name",
            "customer_email",
            "customer_user_id",
            "payment_method",
            "amount",
            "status",
            "paid_at",
            "transactions",
            "created_at",
        ]
        read_only_fields = [
            "id",
            "order_number",
            "order_status",
            "customer_name",
            "customer_email",
            "customer_user_id",
            "amount",
            "status",
            "paid_at",
            "transactions",
            "created_at",
        ]

    def get_customer_name(self, obj) -> str:
        cp = obj.order.customer
        return cp.full_name or cp.user.username or cp.user.email


class PaymentVerifySerializer(serializers.Serializer):
    payment_id = serializers.UUIDField()
    provider_transaction_id = serializers.CharField(max_length=150)
