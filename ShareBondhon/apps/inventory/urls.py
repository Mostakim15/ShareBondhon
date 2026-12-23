from django.urls import path

from apps.inventory.views import (
    InventoryAdjustView,
    InventoryDetailView,
    InventoryHistoryView,
    InventoryListView,
)

app_name = "inventory"

urlpatterns = [
    path("", InventoryListView.as_view(), name="list"),
    path("adjust/", InventoryAdjustView.as_view(), name="adjust"),
    path("history/", InventoryHistoryView.as_view(), name="history"),
    path("<uuid:product_id>/", InventoryDetailView.as_view(), name="detail"),
]
