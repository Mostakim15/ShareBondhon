from django.urls import path

from apps.cart.views import CartDetailView, CartItemCreateView, CartItemUpdateDeleteView

app_name = "cart"

urlpatterns = [
    path("", CartDetailView.as_view(), name="detail"),
    path("items/", CartItemCreateView.as_view(), name="item-create"),
    path("items/<uuid:pk>/", CartItemUpdateDeleteView.as_view(), name="item-detail"),
]
