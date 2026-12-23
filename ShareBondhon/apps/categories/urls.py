from django.urls import include, path
from rest_framework.routers import DefaultRouter

from apps.categories.views import CategoryViewSet, SubCategoryViewSet

app_name = "categories"

router = DefaultRouter()
router.register("subcategories", SubCategoryViewSet, basename="subcategory")
router.register("", CategoryViewSet, basename="category")

urlpatterns = [
    path("", include(router.urls)),
]
