from rest_framework import serializers

from apps.sellers.models import (
    SellerDocument,
    SellerProfile,
    SellerStatusHistory,
    SellerVerification,
    SellerWarning,
)
from core.utils import generate_unique_slug


class SellerStatusHistorySerializer(serializers.ModelSerializer):
    class Meta:
        model = SellerStatusHistory
        fields = ["id", "old_status", "new_status", "reason", "created_at"]
        read_only_fields = fields


class SellerDocumentSerializer(serializers.ModelSerializer):
    class Meta:
        model = SellerDocument
        fields = [
            "id",
            "document_type",
            "private_file_key",
            "document_number_masked",
            "status",
            "uploaded_at",
            "verified_at",
        ]
        read_only_fields = ["id", "status", "uploaded_at", "verified_at"]


class SellerVerificationSerializer(serializers.ModelSerializer):
    class Meta:
        model = SellerVerification
        fields = [
            "id",
            "verification_type",
            "status",
            "review_notes",
            "submitted_at",
            "reviewed_at",
        ]
        read_only_fields = ["id", "status", "review_notes", "submitted_at", "reviewed_at"]


class SellerProfileSerializer(serializers.ModelSerializer):
    email = serializers.EmailField(source="user.email", read_only=True)
    username = serializers.CharField(source="user.username", read_only=True)
    is_verified = serializers.BooleanField(source="user.is_verified", read_only=True)
    warning_count = serializers.SerializerMethodField()
    remark_count = serializers.SerializerMethodField()
    profile_image_url = serializers.SerializerMethodField()
    profile_completion = serializers.SerializerMethodField()

    class Meta:
        model = SellerProfile
        fields = [
            "id",
            "email",
            "username",
            "is_verified",
            "business_address",
            "shop_name",
            "shop_slug",
            "shop_description",
            "profile_image_url",
            "profile_completion",
            "business_type",
            "seller_status",
            "warning_count",
            "remark_count",
            "applied_at",
            "approved_at",
        ]
        read_only_fields = [
            "id",
            "email",
            "username",
            "is_verified",
            "shop_slug",
            "profile_image_url",
            "profile_completion",
            "seller_status",
            "warning_count",
            "remark_count",
            "applied_at",
            "approved_at",
        ]

    def get_profile_image_url(self, obj) -> str | None:
        if not obj.profile_image:
            return None
        request = self.context.get("request")
        url = obj.profile_image.url
        return request.build_absolute_uri(url) if request else url

    def get_profile_completion(self, obj) -> dict:
        return obj.get_profile_completion()

    def get_warning_count(self, obj) -> int:
        if hasattr(obj, "annotated_warning_count"):
            return obj.annotated_warning_count
        return obj.warnings.filter(warning_type=SellerWarning.WarningType.WARNING).count()

    def get_remark_count(self, obj) -> int:
        if hasattr(obj, "annotated_remark_count"):
            return obj.annotated_remark_count
        return obj.warnings.filter(warning_type=SellerWarning.WarningType.REMARK).count()


class SellerApplySerializer(serializers.ModelSerializer):
    class Meta:
        model = SellerProfile
        fields = ["shop_name", "shop_description", "business_type", "business_address"]

    def validate_business_address(self, address):
        if address and address.user_id != self.context["request"].user.id:
            raise serializers.ValidationError("You can only select your own address.")
        return address

    def create(self, validated_data):
        user = self.context["request"].user
        if SellerProfile.objects.filter(user=user).exists():
            raise serializers.ValidationError("You already have a seller profile.")
        shop_name = validated_data["shop_name"]
        seller = SellerProfile.objects.create(
            user=user,
            shop_slug=generate_unique_slug(SellerProfile, shop_name, slug_field="shop_slug"),
            seller_status=SellerProfile.Status.PENDING,
            **validated_data,
        )
        SellerStatusHistory.objects.create(
            seller=seller,
            changed_by=user,
            old_status="",
            new_status=SellerProfile.Status.PENDING,
            reason="Seller application submitted.",
        )
        return seller


class SellerDecisionSerializer(serializers.Serializer):
    reason = serializers.CharField(max_length=2000, required=False, allow_blank=True, default="")


class SellerWarningSerializer(serializers.ModelSerializer):
    shop_name = serializers.CharField(source="seller.shop_name", read_only=True)
    user_email = serializers.EmailField(source="user.email", read_only=True)
    issued_by_email = serializers.EmailField(source="issued_by.email", read_only=True, default=None)

    class Meta:
        model = SellerWarning
        fields = [
            "id",
            "seller",
            "shop_name",
            "user",
            "user_email",
            "issued_by_email",
            "warning_type",
            "message",
            "created_at",
        ]
        read_only_fields = fields


class SellerWarningCreateSerializer(serializers.Serializer):
    warning_type = serializers.ChoiceField(
        choices=SellerWarning.WarningType.choices,
        default=SellerWarning.WarningType.WARNING,
    )
    message = serializers.CharField(max_length=2000, trim_whitespace=True)

    def validate_message(self, value):
        if not value.strip():
            raise serializers.ValidationError("Message / reason cannot be empty.")
        return value.strip()
