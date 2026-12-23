from drf_spectacular.utils import extend_schema
from rest_framework import generics, status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.inventory.models import Inventory, StockMovement
from apps.inventory.serializers import (
    InventorySerializer,
    StockAdjustSerializer,
    StockMovementSerializer,
)
from apps.inventory.services import adjust_stock
from apps.products.models import Product
from core.permissions import IsApprovedSeller, IsVerifiedActive


class InventoryListView(generics.ListAPIView):
    serializer_class = InventorySerializer
    permission_classes = [IsVerifiedActive]

    def get_queryset(self):
        user = self.request.user
        qs = Inventory.objects.select_related("product", "product__seller").all()
        if user.is_manager or user.is_admin_role:
            return qs
        if user.is_seller:
            return qs.filter(product__seller=user.seller_profile)
        return qs.none()


class InventoryDetailView(generics.RetrieveAPIView):
    serializer_class = InventorySerializer
    permission_classes = [IsVerifiedActive]
    lookup_field = "product_id"

    def get_queryset(self):
        user = self.request.user
        qs = Inventory.objects.select_related("product", "product__seller").all()
        if user.is_manager or user.is_admin_role:
            return qs
        if user.is_seller:
            return qs.filter(product__seller=user.seller_profile)
        return qs.none()


class InventoryAdjustView(APIView):
    permission_classes = [IsApprovedSeller]

    @extend_schema(
        tags=["Inventory"],
        summary="Adjust stock quantity for seller's own product",
        request=StockAdjustSerializer,
        responses={200: InventorySerializer},
    )
    def post(self, request):
        serializer = StockAdjustSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        product = Product.objects.filter(
            pk=serializer.validated_data["product_id"],
            seller=request.user.seller_profile,
        ).first()
        if not product:
            return Response({"detail": "Product not found."}, status=status.HTTP_404_NOT_FOUND)
        delta = serializer.validated_data["quantity_delta"]
        movement_type = (
            StockMovement.MovementType.RESTOCK if delta > 0 else StockMovement.MovementType.ADJUSTMENT
        )
        inv = adjust_stock(
            product=product,
            quantity_delta=delta,
            actor=request.user,
            movement_type=movement_type,
            note=serializer.validated_data.get("note", ""),
        )
        return Response(InventorySerializer(inv).data)


class InventoryHistoryView(generics.ListAPIView):
    serializer_class = StockMovementSerializer
    permission_classes = [IsVerifiedActive]

    def get_queryset(self):
        user = self.request.user
        qs = StockMovement.objects.select_related("inventory", "inventory__product").all()
        product_id = self.request.query_params.get("product_id")
        if product_id:
            qs = qs.filter(inventory__product_id=product_id)
        if user.is_manager or user.is_admin_role:
            return qs
        if user.is_seller:
            return qs.filter(inventory__product__seller=user.seller_profile)
        return qs.none()
