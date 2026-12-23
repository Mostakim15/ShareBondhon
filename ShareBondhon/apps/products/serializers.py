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


class ProductImageSerializer(serializers.ModelSerializer):
    class Meta:
        model = ProductImage
        fields = ["id", "image_key", "alt_text", "is_primary", "display_order", "created_at"]
        read_only_fields = ["id", "created_at"]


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
    images = ProductImageSerializer(many=True, read_only=True)
    medicine_details = MedicineDetailsSerializer(required=False)
    book_details = BookDetailsSerializer(required=False)
    clothing_details = ClothingDetailsSerializer(required=False)
    available_quantity = serializers.IntegerField(
        source="inventory.available_quantity", read_only=True, default=0
    )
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
            "status",
            "available_quantity",
            "images",
            "published_at",
            "created_at",
            "updated_at",
        ]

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
