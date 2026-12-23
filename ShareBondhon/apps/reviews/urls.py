from django.urls import path

from apps.reviews.views import (
    ProductReviewListView,
    ReviewListCreateView,
    SellerReviewListView,
)

app_name = "reviews"

urlpatterns = [
    path("", ReviewListCreateView.as_view(), name="list-create"),
    path("product/<uuid:product_id>/", ProductReviewListView.as_view(), name="by-product"),
    path("seller/<uuid:seller_id>/", SellerReviewListView.as_view(), name="by-seller"),
]
