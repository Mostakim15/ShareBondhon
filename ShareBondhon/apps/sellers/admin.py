from django.contrib import admin

from apps.sellers.models import (
    SellerDocument,
    SellerProfile,
    SellerStatusHistory,
    SellerVerification,
)
from core.admin import admin_site


@admin.register(SellerProfile, site=admin_site)
class SellerProfileAdmin(admin.ModelAdmin):
    list_display = ("shop_name", "user", "business_type", "seller_status", "applied_at", "approved_at")
    list_filter = ("seller_status", "business_type")
    search_fields = ("shop_name", "shop_slug", "user__email")
    readonly_fields = ("applied_at", "approved_at")


@admin.register(SellerDocument, site=admin_site)
class SellerDocumentAdmin(admin.ModelAdmin):
    list_display = ("seller", "document_type", "status", "uploaded_at", "verified_at")
    list_filter = ("document_type", "status")


@admin.register(SellerVerification, site=admin_site)
class SellerVerificationAdmin(admin.ModelAdmin):
    list_display = ("seller", "verification_type", "status", "submitted_at", "reviewed_at")
    list_filter = ("status",)


@admin.register(SellerStatusHistory, site=admin_site)
class SellerStatusHistoryAdmin(admin.ModelAdmin):
    list_display = ("seller", "old_status", "new_status", "changed_by", "created_at")
    list_filter = ("new_status",)
    readonly_fields = ("seller", "changed_by", "old_status", "new_status", "reason", "created_at")
