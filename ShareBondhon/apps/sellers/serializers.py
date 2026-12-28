import re

from rest_framework import serializers

from apps.sellers.models import (
    SellerDocument,
    SellerProfile,
    SellerStatusHistory,
    SellerVerification,
    SellerWarning,
)
from core.utils import generate_unique_slug
from core.validators import normalize_bd_phone, validate_phone_number

BD_NID_RE = re.compile(r"^(\d{10}|\d{13}|\d{17})$")


def mask_nid(nid: str) -> str:
    clean = re.sub(r"\D", "", nid or "")
    if not clean:
        return ""
    if len(clean) <= 4:
        return "*" * len(clean)
    return f"{clean[:3]}{'*' * (len(clean) - 6)}{clean[-3:]}"


class SellerStatusHistorySerializer(serializers.ModelSerializer):
    class Meta:
        model = SellerStatusHistory
        fields = ["id", "old_status", "new_status", "reason", "created_at"]
        read_only_fields = fields


class SellerDocumentSerializer(serializers.ModelSerializer):
    file_url = serializers.SerializerMethodField()

    class Meta:
        model = SellerDocument
        fields = [
            "id",
            "document_type",
            "file",
            "file_url",
            "private_file_key",
            "document_number_masked",
            "rejection_reason",
            "status",
            "uploaded_at",
            "verified_at",
        ]
        read_only_fields = ["id", "file_url", "rejection_reason", "status", "uploaded_at", "verified_at"]
        extra_kwargs = {
            "file": {"required": False, "allow_null": True},
            "private_file_key": {"required": False, "allow_blank": True},
        }

    def get_file_url(self, obj) -> str | None:
        if not obj.file:
            return None
        request = self.context.get("request")
        url = obj.file.url
        return request.build_absolute_uri(url) if request else url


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
    nid_front_image_url = serializers.SerializerMethodField()
    nid_back_image_url = serializers.SerializerMethodField()
    trade_license_file_url = serializers.SerializerMethodField()
    tin_certificate_file_url = serializers.SerializerMethodField()
    drug_license_file_url = serializers.SerializerMethodField()
    nid_number_masked = serializers.SerializerMethodField()
    is_business_tier = serializers.BooleanField(read_only=True)
    profile_completion = serializers.SerializerMethodField()
    kyc_missing = serializers.SerializerMethodField()

    class Meta:
        model = SellerProfile
        fields = [
            "id",
            "email",
            "username",
            "is_verified",
            "business_address",
            "seller_tier",
            "is_business_tier",
            "shop_name",
            "shop_slug",
            "shop_description",
            "profile_image_url",
            "profile_completion",
            "kyc_missing",
            "business_type",
            "nid_number",
            "nid_number_masked",
            "verified_phone",
            "nid_front_image_url",
            "nid_back_image_url",
            "trade_license_number",
            "trade_license_file_url",
            "tin_number",
            "tin_certificate_file_url",
            "drug_license_number",
            "drug_license_file_url",
            "bank_or_mfs_account_name",
            "kyc_submitted_at",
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
            "is_business_tier",
            "shop_slug",
            "profile_image_url",
            "profile_completion",
            "kyc_missing",
            "nid_number_masked",
            "nid_front_image_url",
            "nid_back_image_url",
            "trade_license_file_url",
            "tin_certificate_file_url",
            "drug_license_file_url",
            "kyc_submitted_at",
            "seller_status",
            "warning_count",
            "remark_count",
            "applied_at",
            "approved_at",
        ]

    def _abs_url(self, field_file) -> str | None:
        if not field_file:
            return None
        request = self.context.get("request")
        url = field_file.url
        return request.build_absolute_uri(url) if request else url

    def get_profile_image_url(self, obj) -> str | None:
        return self._abs_url(obj.profile_image)

    def get_nid_front_image_url(self, obj) -> str | None:
        if self.context.get("redact_kyc"):
            return None
        return self._abs_url(obj.nid_front_image)

    def get_nid_back_image_url(self, obj) -> str | None:
        if self.context.get("redact_kyc"):
            return None
        return self._abs_url(obj.nid_back_image)

    def get_trade_license_file_url(self, obj) -> str | None:
        if self.context.get("redact_kyc"):
            return None
        return self._abs_url(obj.trade_license_file)

    def get_tin_certificate_file_url(self, obj) -> str | None:
        if self.context.get("redact_kyc"):
            return None
        return self._abs_url(obj.tin_certificate_file)

    def get_drug_license_file_url(self, obj) -> str | None:
        if self.context.get("redact_kyc"):
            return None
        return self._abs_url(obj.drug_license_file)

    def get_nid_number_masked(self, obj) -> str:
        return mask_nid(obj.nid_number)

    def get_profile_completion(self, obj) -> dict:
        return obj.get_profile_completion()

    def get_kyc_missing(self, obj) -> list[dict]:
        return obj.get_kyc_missing_items()

    def get_warning_count(self, obj) -> int:
        if hasattr(obj, "annotated_warning_count"):
            return obj.annotated_warning_count
        return obj.warnings.filter(warning_type=SellerWarning.WarningType.WARNING).count()

    def get_remark_count(self, obj) -> int:
        if hasattr(obj, "annotated_remark_count"):
            return obj.annotated_remark_count
        return obj.warnings.filter(warning_type=SellerWarning.WarningType.REMARK).count()

    def validate_nid_number(self, value):
        cleaned = re.sub(r"\D", "", value or "")
        if not cleaned:
            return ""
        if not BD_NID_RE.match(cleaned):
            raise serializers.ValidationError("NID number must be 10, 13, or 17 digits.")
        return cleaned

    def validate_verified_phone(self, value):
        return validate_phone_number(value)

    def validate(self, attrs):
        tier = attrs.get("seller_tier", getattr(self.instance, "seller_tier", SellerProfile.SellerTier.PRIMARY))
        btype = attrs.get("business_type", getattr(self.instance, "business_type", SellerProfile.BusinessType.INDIVIDUAL))
        # Keep seller_tier and business_type cleanly synchronized
        if "seller_tier" in attrs and "business_type" not in attrs:
            if tier == SellerProfile.SellerTier.PRIMARY:
                attrs["business_type"] = SellerProfile.BusinessType.INDIVIDUAL
            elif btype == SellerProfile.BusinessType.INDIVIDUAL:
                attrs["business_type"] = SellerProfile.BusinessType.SHOP
        elif "business_type" in attrs and "seller_tier" not in attrs:
            attrs["seller_tier"] = (
                SellerProfile.SellerTier.PRIMARY
                if btype == SellerProfile.BusinessType.INDIVIDUAL
                else SellerProfile.SellerTier.BUSINESS
            )
        return attrs

    def to_representation(self, instance):
        data = super().to_representation(instance)
        if self.context.get("redact_kyc"):
            data["nid_number"] = data["nid_number_masked"]
        return data


class SellerApplySerializer(serializers.ModelSerializer):
    class Meta:
        model = SellerProfile
        fields = [
            "shop_name",
            "shop_description",
            "seller_tier",
            "business_type",
            "business_address",
            "nid_number",
            "verified_phone",
            "trade_license_number",
            "tin_number",
            "drug_license_number",
        ]
        extra_kwargs = {
            "seller_tier": {"required": False},
            "business_type": {"required": False},
            "nid_number": {"required": False, "allow_blank": True},
            "verified_phone": {"required": False, "allow_blank": True},
            "trade_license_number": {"required": False, "allow_blank": True},
            "tin_number": {"required": False, "allow_blank": True},
            "drug_license_number": {"required": False, "allow_blank": True},
        }

    def validate_business_address(self, address):
        if address and address.user_id != self.context["request"].user.id:
            raise serializers.ValidationError("You can only select your own address.")
        return address

    def validate_nid_number(self, value):
        cleaned = re.sub(r"\D", "", value or "")
        if not cleaned:
            return ""
        if not BD_NID_RE.match(cleaned):
            raise serializers.ValidationError("NID number must be 10, 13, or 17 digits.")
        return cleaned

    def validate_verified_phone(self, value):
        return validate_phone_number(value)

    def validate(self, attrs):
        tier = attrs.get("seller_tier")
        btype = attrs.get("business_type")
        if tier == SellerProfile.SellerTier.PRIMARY and not btype:
            attrs["business_type"] = SellerProfile.BusinessType.INDIVIDUAL
        elif tier == SellerProfile.SellerTier.BUSINESS and (not btype or btype == SellerProfile.BusinessType.INDIVIDUAL):
            attrs["business_type"] = SellerProfile.BusinessType.SHOP
        elif not tier and btype:
            attrs["seller_tier"] = (
                SellerProfile.SellerTier.PRIMARY
                if btype == SellerProfile.BusinessType.INDIVIDUAL
                else SellerProfile.SellerTier.BUSINESS
            )
        return attrs

    def create(self, validated_data):
        user = self.context["request"].user
        if SellerProfile.objects.filter(user=user).exists():
            raise serializers.ValidationError("You already have a seller profile.")
        shop_name = validated_data["shop_name"]
        tier = validated_data.get("seller_tier", SellerProfile.SellerTier.PRIMARY)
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
            reason=f"{tier} seller application submitted.",
        )
        return seller


class SellerDecisionSerializer(serializers.Serializer):
    reason = serializers.CharField(max_length=2000, required=False, allow_blank=True, default="")


class SellerDocumentDecisionSerializer(serializers.Serializer):
    status = serializers.ChoiceField(
        choices=[SellerDocument.Status.VERIFIED, SellerDocument.Status.REJECTED]
    )
    rejection_reason = serializers.CharField(max_length=1000, required=False, allow_blank=True, default="")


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
