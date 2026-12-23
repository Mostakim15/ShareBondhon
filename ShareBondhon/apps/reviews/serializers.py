from rest_framework import serializers

from apps.reviews.models import Review, SellerReview


class ReviewSerializer(serializers.ModelSerializer):
    customer_name = serializers.CharField(source="customer.full_name", read_only=True)

    class Meta:
        model = Review
        fields = ["id", "customer_name", "product", "order_item", "rating", "comment", "created_at"]
        read_only_fields = ["id", "customer_name", "product", "created_at"]

    def validate_rating(self, value):
        if not 1 <= value <= 5:
            raise serializers.ValidationError("Rating must be between 1 and 5.")
        return value

    def validate_order_item(self, order_item):
        user = self.context["request"].user
        if order_item.seller_order.order.customer_id != user.customer_profile.id:
            raise serializers.ValidationError("You can only review items you purchased.")
        return order_item

    def create(self, validated_data):
        order_item = validated_data["order_item"]
        return Review.objects.create(
            customer=self.context["request"].user.customer_profile,
            product=order_item.product,
            **validated_data,
        )


class SellerReviewSerializer(serializers.ModelSerializer):
    class Meta:
        model = SellerReview
        fields = ["id", "seller", "seller_order", "rating", "comment", "created_at"]
        read_only_fields = ["id", "created_at"]
