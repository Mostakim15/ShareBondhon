from django.contrib import admin

from apps.inventory.models import Inventory, StockMovement, StockReservation
from core.admin import admin_site


@admin.register(Inventory, site=admin_site)
class InventoryAdmin(admin.ModelAdmin):
    list_display = ("product", "available_quantity", "reserved_quantity", "sold_quantity", "updated_at")
    search_fields = ("product__title",)


@admin.register(StockMovement, site=admin_site)
class StockMovementAdmin(admin.ModelAdmin):
    list_display = ("inventory", "movement_type", "quantity_delta", "created_at")
    list_filter = ("movement_type",)


@admin.register(StockReservation, site=admin_site)
class StockReservationAdmin(admin.ModelAdmin):
    list_display = ("inventory", "order_id", "quantity", "status", "created_at")
    list_filter = ("status",)
