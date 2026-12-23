from apps.shipping.models import CourierService, Shipment, ShipmentTracking
from core.admin import admin_site

admin_site.register(CourierService)
admin_site.register(Shipment)
admin_site.register(ShipmentTracking)
