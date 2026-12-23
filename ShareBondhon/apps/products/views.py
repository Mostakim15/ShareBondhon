from django.db import transaction
from django.utils import timezone
from drf_spectacular.utils import extend_schema
from rest_framework import filters, generics, status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.audit_logs.services import log_audit_event
from apps.notifications.services import create_notification
from apps.products.models import (
    Product,
    ProductApprovalReview,
    ProductStatusHistory,
)
from apps.products.serializers import (
    ProductImageSerializer,
    ProductReviewDecisionSerializer,
    ProductSerializer,
)
from core.permissions import IsApprovedSeller, IsManagerOrAdmin


class ProductViewSet(viewsets.ModelViewSet):
    """Marketplace product browsing (public) and seller management."""

    serializer_class = ProductSerializer
    filter_backends = [filters.SearchFilter, filters.OrderingFilter]
    search_fields = ["title", "description", "brand"]
    ordering_fields = ["price", "created_at", "published_at"]
    ordering = ["-created_at"]

    def get_permissions(self):
        if self.action in ("list", "retrieve"):
            return [AllowAny()]
        if self.action == "pending":
            return [IsManagerOrAdmin()]
        return [IsApprovedSeller()]

    def get_queryset(self):
        qs = (
            Product.objects.select_related(
                "seller",
                "subcategory",
                "subcategory__category",
                "inventory",
                "medicine_details",
                "book_details",
                "clothing_details",
            )
            .prefetch_related("images")
            .all()
        )
        user = self.request.user
        if self.action == "my_products" and user.is_authenticated and user.is_seller:
            return qs.filter(seller=user.seller_profile)
        if self.action == "pending":
            return qs.filter(status=Product.Status.PENDING_REVIEW)
        if self.action in ("update", "partial_update", "destroy", "submit", "add_image"):
            if user.is_authenticated and user.is_seller:
                return qs.filter(seller=user.seller_profile)
            return qs.none()

        # Public listing shows published products only.
        qs = qs.filter(status=Product.Status.PUBLISHED)
        params = self.request.query_params
        if category := params.get("category"):
            qs = qs.filter(subcategory__category__slug=category)
        if subcategory := params.get("subcategory"):
            qs = qs.filter(subcategory__slug=subcategory)
        if condition := params.get("condition"):
            qs = qs.filter(condition=condition.upper())
        if min_price := params.get("min_price"):
            qs = qs.filter(price__gte=min_price)
        if max_price := params.get("max_price"):
            qs = qs.filter(price__lte=max_price)
        return qs

    def perform_destroy(self, instance):
        old = instance.status
        instance.status = Product.Status.ARCHIVED
        instance.save(update_fields=["status", "updated_at"])
        ProductStatusHistory.objects.create(
            product=instance,
            old_status=old,
            new_status=Product.Status.ARCHIVED,
            reason="Archived by seller.",
        )

    @extend_schema(tags=["Products"], summary="List current seller's products")
    @action(detail=False, methods=["get"], url_path="my-products")
    def my_products(self, request):
        page = self.paginate_queryset(self.get_queryset())
        if page is not None:
            serializer = self.get_serializer(page, many=True)
            return self.get_paginated_response(serializer.data)
        return Response(self.get_serializer(self.get_queryset(), many=True).data)

    @extend_schema(tags=["Products"], summary="List products pending manager approval")
    @action(detail=False, methods=["get"], url_path="pending")
    def pending(self, request):
        page = self.paginate_queryset(self.get_queryset())
        if page is not None:
            serializer = self.get_serializer(page, many=True)
            return self.get_paginated_response(serializer.data)
        return Response(self.get_serializer(self.get_queryset(), many=True).data)

    @extend_schema(tags=["Products"], summary="Submit draft product for manager review")
    @action(detail=True, methods=["post"], url_path="submit")
    @transaction.atomic
    def submit(self, request, pk=None):
        product = self.get_object()
        old_status = product.status
        product.status = Product.Status.PENDING_REVIEW
        product.save(update_fields=["status", "updated_at"])
        ProductStatusHistory.objects.create(
            product=product,
            old_status=old_status,
            new_status=Product.Status.PENDING_REVIEW,
            reason="Submitted by seller for approval.",
        )
        return Response(ProductSerializer(product).data)

    @extend_schema(
        tags=["Products"],
        summary="Attach an image reference to a product",
        request=ProductImageSerializer,
        responses={201: ProductImageSerializer},
    )
    @action(detail=True, methods=["post"], url_path="images")
    def add_image(self, request, pk=None):
        product = self.get_object()
        serializer = ProductImageSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        image = serializer.save(product=product)
        return Response(ProductImageSerializer(image).data, status=status.HTTP_201_CREATED)


class _ManagerProductDecisionView(APIView):
    permission_classes = [IsManagerOrAdmin]
    decision = None
    target_status = None

    @transaction.atomic
    def patch(self, request, pk):
        product = Product.objects.select_related("seller__user", "medicine_details").filter(pk=pk).first()
        if not product:
            return Response({"detail": "Product not found."}, status=status.HTTP_404_NOT_FOUND)
        serializer = ProductReviewDecisionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        remarks = serializer.validated_data.get("remarks", "").strip()

        if self.target_status == Product.Status.REJECTED and not remarks:
            return Response(
                {"remarks": "Remarks are required when rejecting a product."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # Safety check: never publish expired medicines.
        if self.target_status == Product.Status.PUBLISHED and hasattr(product, "medicine_details"):
            if product.medicine_details.expiry_date <= timezone.localdate():
                return Response(
                    {"detail": "Cannot publish an expired medicine listing."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

        old_status = product.status
        product.status = self.target_status
        update_fields = ["status", "updated_at"]
        if self.target_status == Product.Status.PUBLISHED:
            product.published_at = timezone.now()
            update_fields.append("published_at")
        product.save(update_fields=update_fields)

        manager_profile = getattr(request.user, "manager_profile", None)
        if manager_profile is not None:
            ProductApprovalReview.objects.create(
                product=product,
                manager=manager_profile,
                decision=self.decision,
                remarks=remarks,
            )
        ProductStatusHistory.objects.create(
            product=product,
            manager=manager_profile,
            old_status=old_status,
            new_status=self.target_status,
            reason=remarks,
        )
        log_audit_event(
            actor=request.user,
            action=f"PRODUCT_{self.decision}",
            target_type="Product",
            target_id=str(product.id),
            old_values={"status": old_status},
            new_values={"status": self.target_status, "remarks": remarks},
        )
        create_notification(
            user=product.seller.user,
            title=f"Product {self.decision.lower()}",
            message=remarks or f"Your product '{product.title}' is now {self.target_status}.",
            notification_type="PRODUCT_APPROVAL",
        )
        return Response(ProductSerializer(product).data)


class ManagerApproveProductView(_ManagerProductDecisionView):
    decision = ProductApprovalReview.Decision.APPROVED
    target_status = Product.Status.PUBLISHED


class ManagerRejectProductView(_ManagerProductDecisionView):
    decision = ProductApprovalReview.Decision.REJECTED
    target_status = Product.Status.REJECTED
