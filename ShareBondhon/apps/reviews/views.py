from rest_framework import generics
from rest_framework.permissions import AllowAny

from apps.reviews.models import Review, SellerReview
from apps.reviews.serializers import ReviewSerializer, SellerReviewSerializer
from core.permissions import IsCustomer


class ReviewListCreateView(generics.ListCreateAPIView):
    serializer_class = ReviewSerializer

    def get_permissions(self):
        if self.request.method == "GET":
            return [AllowAny()]
        return [IsCustomer()]

    def get_queryset(self):
        return Review.objects.select_related("customer", "product").all()


class ProductReviewListView(generics.ListAPIView):
    serializer_class = ReviewSerializer
    permission_classes = [AllowAny]

    def get_queryset(self):
        return Review.objects.select_related("customer").filter(product_id=self.kwargs["product_id"])


class SellerReviewListView(generics.ListAPIView):
    serializer_class = SellerReviewSerializer
    permission_classes = [AllowAny]

    def get_queryset(self):
        return SellerReview.objects.filter(seller_id=self.kwargs["seller_id"])
