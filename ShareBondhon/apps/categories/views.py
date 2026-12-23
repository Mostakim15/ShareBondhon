from drf_spectacular.utils import extend_schema, extend_schema_view
from rest_framework import filters, viewsets
from rest_framework.permissions import AllowAny

from apps.categories.models import Category, SubCategory
from apps.categories.serializers import CategorySerializer, SubCategorySerializer
from core.permissions import IsManagerOrAdmin


@extend_schema_view(
    list=extend_schema(tags=["Categories"]),
    retrieve=extend_schema(tags=["Categories"]),
    create=extend_schema(tags=["Categories"]),
    partial_update=extend_schema(tags=["Categories"]),
    update=extend_schema(tags=["Categories"]),
    destroy=extend_schema(tags=["Categories"]),
)
class CategoryViewSet(viewsets.ModelViewSet):
    serializer_class = CategorySerializer
    filter_backends = [filters.SearchFilter]
    search_fields = ["name", "description"]

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [AllowAny()]
        return [IsManagerOrAdmin()]

    def get_queryset(self):
        qs = Category.objects.prefetch_related("subcategories").all()
        if not (
            self.request.user.is_authenticated
            and (self.request.user.is_manager or self.request.user.is_admin_role)
        ):
            qs = qs.filter(is_active=True)
        return qs

    def perform_destroy(self, instance):
        # Soft-archive instead of hard-deleting referenced categories.
        instance.is_active = False
        instance.save(update_fields=["is_active"])


@extend_schema_view(
    list=extend_schema(tags=["Categories"]),
    retrieve=extend_schema(tags=["Categories"]),
    create=extend_schema(tags=["Categories"]),
    partial_update=extend_schema(tags=["Categories"]),
    update=extend_schema(tags=["Categories"]),
    destroy=extend_schema(tags=["Categories"]),
)
class SubCategoryViewSet(viewsets.ModelViewSet):
    serializer_class = SubCategorySerializer
    filter_backends = [filters.SearchFilter]
    search_fields = ["name"]

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [AllowAny()]
        return [IsManagerOrAdmin()]

    def get_queryset(self):
        qs = SubCategory.objects.select_related("category").all()
        category_id = self.request.query_params.get("category")
        if category_id:
            qs = qs.filter(category_id=category_id)
        if not (
            self.request.user.is_authenticated
            and (self.request.user.is_manager or self.request.user.is_admin_role)
        ):
            qs = qs.filter(is_active=True, category__is_active=True)
        return qs

    def perform_destroy(self, instance):
        instance.is_active = False
        instance.save(update_fields=["is_active"])
