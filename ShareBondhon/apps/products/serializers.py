from decimal import Decimal
from pathlib import Path

from django.db import transaction
from django.utils import timezone
from rest_framework import serializers

from apps.inventory.models import Inventory
from apps.products.models import (
    BookDetails,
    ClothingDetails,
    MedicineDetails,
    Product,
    ProductImage,
)
from core.utils import generate_unique_slug

MAX_PRODUCT_IMAGE_BYTES = 4 * 1024 * 1024  # 4 MB per image
MAX_PRODUCT_IMAGES = 4
ALLOWED_IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}
ALLOWED_IMAGE_CONTENT_TYPES = {"image/jpeg", "image/png", "image/webp"}


def _has_valid_image_magic_bytes(uploaded_file) -> bool:
    pos = uploaded_file.tell()
    header = uploaded_file.read(12)
    uploaded_file.seek(pos)
    if header.startswith(b"\xff\xd8\xff"):
        return True  # JPEG
    if header.startswith(b"\x89PNG\r\n\x1a\n"):
        return True  # PNG
    if len(header) >= 12 and header[:4] == b"RIFF" and header[8:12] == b"WEBP":
        return True  # WebP
    return False


class ProductImageSerializer(serializers.ModelSerializer):
    image_url = serializers.SerializerMethodField()

    class Meta:
        model = ProductImage
        fields = [
            "id",
            "image_file",
            "image_url",
            "image_key",
            "angle_type",
            "alt_text",
            "is_primary",
            "is_approved",
            "file_size",
            "display_order",
            "created_at",
        ]
        read_only_fields = ["id", "image_url", "is_approved", "file_size", "created_at"]
        extra_kwargs = {
            "image_file": {"write_only": True, "required": False},
            "image_key": {"required": False, "allow_blank": True},
        }

    def get_image_url(self, obj) -> str | None:
        if obj.image_file:
            request = self.context.get("request")
            url = obj.image_file.url
            return request.build_absolute_uri(url) if request else url
        key = (obj.image_key or "").strip()
        if key.startswith(("https://", "http://")):
            return key
        return None

    def validate(self, attrs):
        image_file = attrs.get("image_file")
        image_key = attrs.get("image_key", "")
        if not image_file and not image_key:
            raise serializers.ValidationError({"image_file": "Please upload an image file."})
        if image_file:
            if image_file.size > MAX_PRODUCT_IMAGE_BYTES:
                raise serializers.ValidationError(
                    {"image_file": "Each image must be 4 MB or smaller."}
                )
            ext = Path(image_file.name).suffix.lower()
            if ext not in ALLOWED_IMAGE_EXTENSIONS:
                raise serializers.ValidationError(
                    {"image_file": "Only JPG, JPEG, PNG, and WEBP images are allowed."}
                )
            content_type = getattr(image_file, "content_type", "")
            if content_type and content_type not in ALLOWED_IMAGE_CONTENT_TYPES:
                raise serializers.ValidationError(
                    {"image_file": "Invalid image content type."}
                )
            if not _has_valid_image_magic_bytes(image_file):
                raise serializers.ValidationError(
                    {"image_file": "The uploaded file is not a valid image."}
                )
        return attrs


class MedicineDetailsSerializer(serializers.ModelSerializer):
    class Meta:
        model = MedicineDetails
        fields = [
            "generic_name",
            "manufacturer",
            "batch_number",
            "manufacturing_date",
            "expiry_date",
            "storage_instruction",
            "dosage_form",
            "strength",
            "units_per_strip",
            "unit_price",
            "strip_price",
            "prescription_required",
        ]

    def validate(self, attrs):
        expiry = attrs.get("expiry_date")
        mfg = attrs.get("manufacturing_date")
        if expiry and expiry <= timezone.localdate():
            raise serializers.ValidationError(
                {"expiry_date": "Expired medicines cannot be listed on ShareBondhon."}
            )
        if mfg and expiry and expiry <= mfg:
            raise serializers.ValidationError(
                {"expiry_date": "Expiry date must be after manufacturing date."}
            )
        units = attrs.get("units_per_strip")
        unit_price = attrs.get("unit_price")
        strip_price = attrs.get("strip_price")
        if units is not None and units <= 0:
            raise serializers.ValidationError({"units_per_strip": "Must be at least 1."})
        if unit_price is not None and unit_price < Decimal("0.00"):
            raise serializers.ValidationError({"unit_price": "Unit price cannot be negative."})
        if strip_price is not None and strip_price < Decimal("0.00"):
            raise serializers.ValidationError({"strip_price": "Strip price cannot be negative."})
        # Auto-derive the missing price when units_per_strip is provided
        if units and strip_price is not None and unit_price is None:
            attrs["unit_price"] = (strip_price / Decimal(units)).quantize(Decimal("0.01"))
        elif units and unit_price is not None and strip_price is None:
            attrs["strip_price"] = (unit_price * Decimal(units)).quantize(Decimal("0.01"))
        return attrs


class BookDetailsSerializer(serializers.ModelSerializer):
    class Meta:
        model = BookDetails
        fields = [
            "author",
            "publisher",
            "isbn",
            "edition",
            "publication_year",
            "language",
            "pages",
        ]


class ClothingDetailsSerializer(serializers.ModelSerializer):
    class Meta:
        model = ClothingDetails
        fields = ["size", "color", "material", "gender", "age_group", "fit_type"]


class ProductSerializer(serializers.ModelSerializer):
    seller_id = serializers.UUIDField(source="seller.id", read_only=True)
    shop_name = serializers.CharField(source="seller.shop_name", read_only=True)
    subcategory_name = serializers.CharField(source="subcategory.name", read_only=True)
    category_name = serializers.CharField(source="subcategory.category.name", read_only=True)
    images = serializers.SerializerMethodField()
    medicine_details = MedicineDetailsSerializer(required=False)
    book_details = BookDetailsSerializer(required=False)
    clothing_details = ClothingDetailsSerializer(required=False)
    available_quantity = serializers.IntegerField(
        source="inventory.available_quantity", read_only=True, default=0
    )
    discount_percent = serializers.IntegerField(read_only=True)
    initial_stock = serializers.IntegerField(write_only=True, required=False, min_value=0, default=0)

    class Meta:
        model = Product
        fields = [
            "id",
            "seller_id",
            "shop_name",
            "subcategory",
            "subcategory_name",
            "category_name",
            "title",
            "slug",
            "description",
            "brand",
            "condition",
            "price",
            "original_price",
            "is_free",
            "discount_percent",
            "status",
            "available_quantity",
            "initial_stock",
            "images",
            "medicine_details",
            "book_details",
            "clothing_details",
            "published_at",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "seller_id",
            "shop_name",
            "subcategory_name",
            "category_name",
            "slug",
            "discount_percent",
            "status",
            "available_quantity",
            "images",
            "published_at",
            "created_at",
            "updated_at",
        ]

    def validate(self, attrs):
        is_free = attrs.get("is_free", getattr(self.instance, "is_free", False))
        price = attrs.get("price", getattr(self.instance, "price", Decimal("0.00")))
        original_price = attrs.get(
            "original_price", getattr(self.instance, "original_price", None)
        )
        if is_free:
            # Keep previous price as original_price if none was passed
            if original_price is None and price and price > Decimal("0.00"):
                attrs["original_price"] = price
            attrs["price"] = Decimal("0.00")
            attrs["is_free"] = True
        else:
            if price is not None and price == Decimal("0.00"):
                attrs["is_free"] = True
            if original_price is not None and price is not None and original_price <= price:
                attrs["original_price"] = None
        return attrs

    def get_images(self, obj):
        show_all = self.context.get("show_all_images", False)
        qs = obj.images.all()
        if not show_all:
            qs = qs.filter(is_approved=True)
        return ProductImageSerializer(qs, many=True, context=self.context).data

    @transaction.atomic
    def create(self, validated_data):
        medicine_data = validated_data.pop("medicine_details", None)
        book_data = validated_data.pop("book_details", None)
        clothing_data = validated_data.pop("clothing_details", None)
        initial_stock = validated_data.pop("initial_stock", 0)
        seller = self.context["request"].user.seller_profile

        slug = generate_unique_slug(
            Product,
            validated_data["title"],
            scope_kwargs={"seller": seller},
        )
        product = Product.objects.create(
            seller=seller,
            slug=slug,
            status=Product.Status.DRAFT,
            **validated_data,
        )
        Inventory.objects.create(product=product, available_quantity=initial_stock)

        if medicine_data is not None:
            MedicineDetails.objects.create(product=product, **medicine_data)
        if book_data is not None:
            BookDetails.objects.create(product=product, **book_data)
        if clothing_data is not None:
            ClothingDetails.objects.create(product=product, **clothing_data)
        return product

    @transaction.atomic
    def update(self, instance, validated_data):
        medicine_data = validated_data.pop("medicine_details", None)
        book_data = validated_data.pop("book_details", None)
        clothing_data = validated_data.pop("clothing_details", None)
        validated_data.pop("initial_stock", None)

        for field, value in validated_data.items():
            setattr(instance, field, value)
        instance.save()

        if medicine_data is not None:
            MedicineDetails.objects.update_or_create(product=instance, defaults=medicine_data)
        if book_data is not None:
            BookDetails.objects.update_or_create(product=instance, defaults=book_data)
        if clothing_data is not None:
            ClothingDetails.objects.update_or_create(product=instance, defaults=clothing_data)
        return instance


class ProductReviewDecisionSerializer(serializers.Serializer):
    remarks = serializers.CharField(max_length=2000, required=False, allow_blank=True, default="")
    approved_image_ids = serializers.ListField(
        child=serializers.UUIDField(),
        required=False,
    )
