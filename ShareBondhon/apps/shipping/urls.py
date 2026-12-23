from django.urls import path

from apps.shipping.views import (
    BookShipmentView,
    CourierListView,
    ShipmentCreateView,
    ShipmentDetailView,
    TrackShipmentView,
)

app_name = "shipping"

urlpatterns = [
    path("couriers/", CourierListView.as_view(), name="couriers"),
    path("shipments/", ShipmentCreateView.as_view(), name="shipments"),
    path("shipments/<uuid:pk>/", ShipmentDetailView.as_view(), name="shipment-detail"),
    path("shipments/<uuid:pk>/book/", BookShipmentView.as_view(), name="shipment-book"),
    path("track/<str:tracking_id>/", TrackShipmentView.as_view(), name="track"),
]
