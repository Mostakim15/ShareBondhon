from pathlib import Path

from rest_framework import serializers

from apps.dashboard.models import OfferBanner

ALLOWED_BANNER_EXTS = {".jpg", ".jpeg", ".png", ".webp"}
MAX_BANNER_BYTES = 4 * 1024 * 1024  # 4 MB


class OfferBannerSerializer(serializers.ModelSerializer):
    image_url = serializers.SerializerMethodField()

    class Meta:
        model = OfferBanner
        fields = [
            "id",
            "title",
            "subtitle",
            "badge_text",
            "banner_type",
            "target_type",
            "target_value",
            "bg_theme",
            "image",
            "image_url",
            "is_active",
            "display_order",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "image_url", "created_at", "updated_at"]
        extra_kwargs = {
            "image": {"write_only": True, "required": False, "allow_null": True},
        }

    def get_image_url(self, obj):
        if not obj.image:
            return None
        request = self.context.get("request")
        url = obj.image.url
        return request.build_absolute_uri(url) if request else url

    def validate_image(self, value):
        if not value:
            return value
        ext = Path(value.name).suffix.lower()
        if ext not in ALLOWED_BANNER_EXTS:
            raise serializers.ValidationError("Only JPG, PNG, or WEBP images are allowed.")
        if value.size > MAX_BANNER_BYTES:
            raise serializers.ValidationError("Banner image must be 4 MB or smaller.")
        return value
