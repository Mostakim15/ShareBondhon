from django.urls import path

from apps.shipping.auto_views import (
    AutoDispatchView,
    AutoProviderListView,
    AutoTrackOrderView,
    PathaoAreasView,
    PathaoCitiesView,
    PathaoStoresView,
    PathaoZonesView,
    RedXAreasView,
    RedXStoresView,
)
from apps.shipping.views import (
    BookShipmentView,
    CourierListView,
    ManagerFulfillmentListView,
    ManagerFulfillmentStatusView,
    ShipmentCreateView,
    ShipmentDetailView,
    ShippingRateListView,
    ShippingRateUpdateView,
    TrackShipmentView,
)

app_name = "shipping"

urlpatterns = [
    path("rates/", ShippingRateListView.as_view(), name="rates"),
    path("rates/<str:zone>/", ShippingRateUpdateView.as_view(), name="rate-update"),
    path("fulfillments/", ManagerFulfillmentListView.as_view(), name="fulfillments"),
    path(
        "fulfillments/<uuid:pk>/status/",
        ManagerFulfillmentStatusView.as_view(),
        name="fulfillment-status",
    ),
    # Pluggable Auto Shipping (Option #2 — Pathao Sandbox + future couriers)
    path("auto/providers/", AutoProviderListView.as_view(), name="auto-providers"),
    path("auto/dispatch/", AutoDispatchView.as_view(), name="auto-dispatch"),
    path("auto/pathao/stores/", PathaoStoresView.as_view(), name="pathao-stores"),
    path("auto/pathao/cities/", PathaoCitiesView.as_view(), name="pathao-cities"),
    path("auto/pathao/zones/", PathaoZonesView.as_view(), name="pathao-zones"),
    path("auto/pathao/areas/", PathaoAreasView.as_view(), name="pathao-areas"),
    path("auto/redx/stores/", RedXStoresView.as_view(), name="redx-stores"),
    path("auto/redx/areas/", RedXAreasView.as_view(), name="redx-areas"),
    path(
        "auto/<str:provider_key>/track/<str:consignment_id>/",
        AutoTrackOrderView.as_view(),
        name="auto-track",
    ),
    path("couriers/", CourierListView.as_view(), name="couriers"),
    path("shipments/", ShipmentCreateView.as_view(), name="shipments"),
    path("shipments/<uuid:pk>/", ShipmentDetailView.as_view(), name="shipment-detail"),
    path("shipments/<uuid:pk>/book/", BookShipmentView.as_view(), name="shipment-book"),
    path("track/<str:tracking_id>/", TrackShipmentView.as_view(), name="track"),
]
