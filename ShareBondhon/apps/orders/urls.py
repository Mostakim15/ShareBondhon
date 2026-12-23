from django.urls import path

from apps.orders.views import (
    CancelOrderView,
    CheckoutView,
    OrderDetailView,
    OrderListView,
    OrderTrackingView,
    SellerOrderListView,
)

app_name = "orders"

urlpatterns = [
    path("checkout/", CheckoutView.as_view(), name="checkout"),
    path("seller-orders/", SellerOrderListView.as_view(), name="seller-orders"),
    path("", OrderListView.as_view(), name="list"),
    path("<uuid:pk>/", OrderDetailView.as_view(), name="detail"),
    path("<uuid:pk>/cancel/", CancelOrderView.as_view(), name="cancel"),
    path("<uuid:pk>/tracking/", OrderTrackingView.as_view(), name="tracking"),
]
