from django.urls import include, path
from rest_framework.routers import DefaultRouter

from apps.products.views import (
    ManagerApproveProductView,
    ManagerRejectProductView,
    ProductViewSet,
)

app_name = "products"

router = DefaultRouter()
router.register("", ProductViewSet, basename="product")

urlpatterns = [
    path("<uuid:pk>/approve/", ManagerApproveProductView.as_view(), name="approve"),
    path("<uuid:pk>/reject/", ManagerRejectProductView.as_view(), name="reject"),
    path("", include(router.urls)),
]
