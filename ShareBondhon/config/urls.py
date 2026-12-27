"""Root URL configuration for the ShareBondhon API."""

from django.conf import settings
from django.conf.urls.static import static
from django.urls import include, path
from drf_spectacular.utils import extend_schema
from drf_spectacular.views import (
    SpectacularAPIView,
    SpectacularRedocView,
    SpectacularSwaggerView,
)
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from core.admin import admin_site


class HealthCheckView(APIView):
    permission_classes = [AllowAny]

    @extend_schema(auth=[], tags=["System"], summary="API health check")
    def get(self, request):
        return Response({"status": "ok", "service": "ShareBondhon API", "version": "1.0.0"})


urlpatterns = [
    path("", HealthCheckView.as_view(), name="root-health"),
    path(settings.ADMIN_URL, admin_site.urls),
    path("api/health/", HealthCheckView.as_view(), name="health"),
    # Versioned v1 API routes (18 modular apps)
    path("api/v1/accounts/", include("apps.accounts.urls")),
    path("api/v1/addresses/", include("apps.addresses.urls")),
    path("api/v1/sellers/", include("apps.sellers.urls")),
    path("api/v1/categories/", include("apps.categories.urls")),
    path("api/v1/products/", include("apps.products.urls")),
    path("api/v1/inventory/", include("apps.inventory.urls")),
    path("api/v1/cart/", include("apps.cart.urls")),
    path("api/v1/wishlist/", include("apps.wishlist.urls")),
    path("api/v1/orders/", include("apps.orders.urls")),
    path("api/v1/payments/", include("apps.payments.urls")),
    path("api/v1/shipping/", include("apps.shipping.urls")),
    path("api/v1/commissions/", include("apps.commissions.urls")),
    path("api/v1/wallets/", include("apps.wallets.urls")),
    path("api/v1/reviews/", include("apps.reviews.urls")),
    path("api/v1/complaints/", include("apps.complaints.urls")),
    path("api/v1/notifications/", include("apps.notifications.urls")),
    path("api/v1/audit-logs/", include("apps.audit_logs.urls")),
    path("api/v1/dashboard/", include("apps.dashboard.urls")),
]

# Expose OpenAPI schema & Swagger UI only in dev (or when EXPOSE_API_DOCS=True)
if settings.EXPOSE_API_DOCS:
    urlpatterns += [
        path("api/schema/", SpectacularAPIView.as_view(permission_classes=[AllowAny]), name="schema"),
        path("api/docs/", SpectacularSwaggerView.as_view(url_name="schema", permission_classes=[AllowAny]), name="swagger-ui"),
        path("api/redoc/", SpectacularRedocView.as_view(url_name="schema", permission_classes=[AllowAny]), name="redoc"),
    ]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
