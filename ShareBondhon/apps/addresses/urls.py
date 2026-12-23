from django.urls import include, path
from rest_framework.routers import DefaultRouter

from apps.addresses.views import AddressViewSet

app_name = "addresses"

router = DefaultRouter()
router.register("", AddressViewSet, basename="address")

urlpatterns = [
    path("", include(router.urls)),
]
