from django.contrib import admin

from apps.addresses.models import Address
from core.admin import admin_site


@admin.register(Address, site=admin_site)
class AddressAdmin(admin.ModelAdmin):
    list_display = ("full_name", "user", "district", "address_type", "is_default", "created_at")
    list_filter = ("address_type", "district", "is_default")
    search_fields = ("full_name", "user__email", "phone", "district")
