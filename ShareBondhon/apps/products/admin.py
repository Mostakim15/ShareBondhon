from django.contrib import admin

from apps.products.models import (
    BookDetails,
    ClothingDetails,
    MedicineDetails,
    Product,
    ProductApprovalReview,
    ProductImage,
    ProductStatusHistory,
)
from core.admin import admin_site


@admin.register(Product, site=admin_site)
class ProductAdmin(admin.ModelAdmin):
    list_display = ("title", "seller", "subcategory", "condition", "price", "status", "created_at")
    list_filter = ("status", "condition")
    search_fields = ("title", "slug", "seller__shop_name")


admin_site.register(ProductImage)
admin_site.register(MedicineDetails)
admin_site.register(BookDetails)
admin_site.register(ClothingDetails)
admin_site.register(ProductApprovalReview)
admin_site.register(ProductStatusHistory)
