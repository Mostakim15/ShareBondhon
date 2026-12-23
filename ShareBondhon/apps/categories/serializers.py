from rest_framework import serializers

from apps.categories.models import Category, SubCategory
from core.utils import generate_unique_slug


class SubCategorySerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source="category.name", read_only=True)

    class Meta:
        model = SubCategory
        fields = ["id", "category", "category_name", "name", "slug", "is_active"]
        read_only_fields = ["id", "slug", "category_name"]

    def create(self, validated_data):
        category = validated_data["category"]
        validated_data["slug"] = generate_unique_slug(
            SubCategory,
            validated_data["name"],
            scope_kwargs={"category": category},
        )
        return super().create(validated_data)


class CategorySerializer(serializers.ModelSerializer):
    subcategories = SubCategorySerializer(many=True, read_only=True)

    class Meta:
        model = Category
        fields = [
            "id",
            "name",
            "slug",
            "description",
            "image_key",
            "is_active",
            "created_at",
            "subcategories",
        ]
        read_only_fields = ["id", "slug", "created_at", "subcategories"]

    def create(self, validated_data):
        validated_data["slug"] = generate_unique_slug(Category, validated_data["name"])
        return super().create(validated_data)
