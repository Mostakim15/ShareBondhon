from django.urls import path

from apps.wishlist.views import (
    WishlistItemCreateView,
    WishlistItemDeleteView,
    WishlistMoveToCartView,
    WishlistView,
)

app_name = "wishlist"

urlpatterns = [
    path("", WishlistView.as_view(), name="detail"),
    path("items/", WishlistItemCreateView.as_view(), name="item-create"),
    path("items/<uuid:pk>/", WishlistItemDeleteView.as_view(), name="item-delete"),
    path("items/<uuid:pk>/move-to-cart/", WishlistMoveToCartView.as_view(), name="move-to-cart"),
]
