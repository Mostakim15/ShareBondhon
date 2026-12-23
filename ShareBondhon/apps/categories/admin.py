from django.contrib import admin

from apps.categories.models import Category, SubCategory
from core.admin import admin_site


@admin.register(Category, site=admin_site)
class CategoryAdmin(admin.ModelAdmin):
    list_display = ("name", "slug", "is_active", "created_at")
    list_filter = ("is_active",)
    search_fields = ("name", "slug")


@admin.register(SubCategory, site=admin_site)
class SubCategoryAdmin(admin.ModelAdmin):
    list_display = ("name", "category", "slug", "is_active")
    list_filter = ("is_active", "category")
    search_fields = ("name", "slug")
