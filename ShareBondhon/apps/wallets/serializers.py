import json
from pathlib import Path

from rest_framework import serializers

from apps.wallets.models import (
    FinancialTransaction,
    SellerPaymentMethod,
    SellerPayout,
    SellerWallet,
)

ALLOWED_PAYOUT_DOC_EXTS = {".jpg", ".jpeg", ".png", ".webp", ".pdf"}
MAX_PAYOUT_DOC_BYTES = 5 * 1024 * 1024  # 5 MB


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
    supporting_document_url = serializers.SerializerMethodField()
    supporting_document_name = serializers.SerializerMethodField()
    payment_details = serializers.JSONField(required=False)

    class Meta:
        model = SellerPayout
        fields = [
            "id",
            "payout_number",
            "amount",
            "payment_method",
            "account_reference",
            "payment_details",
            "supporting_document",
            "supporting_document_url",
            "supporting_document_name",
            "transfer_reference",
            "manager_note",
            "status",
            "processed_at",
            "updated_at",
            "created_at",
        ]
        read_only_fields = [
            "id",
            "payout_number",
            "supporting_document_url",
            "supporting_document_name",
            "transfer_reference",
            "manager_note",
            "status",
            "processed_at",
            "updated_at",
            "created_at",
        ]
        extra_kwargs = {
            "supporting_document": {"write_only": True, "required": False, "allow_null": True},
        }

    def get_supporting_document_url(self, obj):
        if not obj.supporting_document:
            return None
        request = self.context.get("request")
        url = obj.supporting_document.url
        return request.build_absolute_uri(url) if request else url

    def get_supporting_document_name(self, obj):
        if not obj.supporting_document:
            return None
        return Path(obj.supporting_document.name).name

    def validate_payment_details(self, value):
        if isinstance(value, str):
            try:
                value = json.loads(value)
            except ValueError:
                raise serializers.ValidationError("payment_details must be valid JSON.")
        if value is None:
            return {}
        if not isinstance(value, dict):
            raise serializers.ValidationError("payment_details must be a JSON object.")
        cleaned = {}
        for k, v in value.items():
            if v is None:
                cleaned[str(k)] = ""
            else:
                cleaned[str(k)] = str(v).strip()
        return cleaned

    def validate_supporting_document(self, value):
        if not value:
            return value
        ext = Path(value.name).suffix.lower()
        if ext not in ALLOWED_PAYOUT_DOC_EXTS:
            raise serializers.ValidationError(
                "Only JPG, PNG, WEBP, or PDF files are allowed for payout verification documents."
            )
        if value.size > MAX_PAYOUT_DOC_BYTES:
            raise serializers.ValidationError("Supporting document must be 5 MB or smaller.")
        return value


class SellerPaymentMethodSerializer(serializers.ModelSerializer):
    payment_details = serializers.JSONField(required=False)

    class Meta:
        model = SellerPaymentMethod
        fields = [
            "id",
            "label",
            "payment_method",
            "account_reference",
            "payment_details",
            "is_default",
            "updated_at",
            "created_at",
        ]
        read_only_fields = ["id", "updated_at", "created_at"]

    def validate_payment_details(self, value):
        if isinstance(value, str):
            try:
                value = json.loads(value)
            except ValueError:
                raise serializers.ValidationError("payment_details must be valid JSON.")
        if value is None:
            return {}
        if not isinstance(value, dict):
            raise serializers.ValidationError("payment_details must be a JSON object.")
        return {str(k): ("" if v is None else str(v).strip()) for k, v in value.items()}
