from django.contrib import admin

from apps.orders.models import Order, OrderItem, OrderStatusHistory, SellerOrder
from core.admin import admin_site


@admin.register(Order, site=admin_site)
class OrderAdmin(admin.ModelAdmin):
    list_display = ("order_number", "customer", "grand_total", "order_status", "payment_status", "created_at")
    list_filter = ("order_status", "payment_status")
    search_fields = ("order_number", "customer__full_name")


admin_site.register(SellerOrder)
admin_site.register(OrderItem)
admin_site.register(OrderStatusHistory)
