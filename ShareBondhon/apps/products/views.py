from django.db import transaction
from django.utils import timezone
from drf_spectacular.utils import extend_schema
from rest_framework import filters, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError as DRFValidationError
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.audit_logs.services import log_audit_event
from apps.notifications.services import create_notification
from apps.products.models import (
    Product,
    ProductApprovalReview,
    ProductImage,
    ProductStatusHistory,
)
from apps.products.serializers import (
    MAX_PRODUCT_IMAGES,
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

    def get_serializer_context(self):
        ctx = super().get_serializer_context()
        if self.action in ("my_products", "pending", "create", "update", "partial_update", "submit"):
            ctx["show_all_images"] = True
        return ctx

    def perform_create(self, serializer):
        seller = self.request.user.seller_profile
        if not seller.business_address_id:
            raise DRFValidationError(
                {
                    "pickup_address": (
                        "Please add your shop pickup address in Shop Profile before adding products."
                    )
                }
            )
        serializer.save()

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
        if not product.seller.business_address_id:
            return Response(
                {
                    "pickup_address": (
                        "Please add your shop pickup address in Shop Profile before submitting products."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )
        missing_kyc = product.seller.get_kyc_missing_items()
        if missing_kyc:
            return Response(
                {
                    "detail": (
                        "Please complete all required KYC information before submitting "
                        "products for manager approval."
                    ),
                    "kyc_required": True,
                    "missing": missing_kyc,
                },
                status=status.HTTP_400_BAD_REQUEST,
            )
        old_status = product.status
        product.status = Product.Status.PENDING_REVIEW
        product.save(update_fields=["status", "updated_at"])
        ProductStatusHistory.objects.create(
            product=product,
            old_status=old_status,
            new_status=Product.Status.PENDING_REVIEW,
            reason="Submitted by seller for approval.",
        )
        return Response(
            ProductSerializer(
                product, context={"request": request, "show_all_images": True}
            ).data
        )

    @extend_schema(
        tags=["Products"],
        summary="Upload a directional product image (max 4 images, max 4 MB each)",
        request=ProductImageSerializer,
        responses={201: ProductImageSerializer},
    )
    @action(
        detail=True,
        methods=["post"],
        url_path="images",
        parser_classes=[MultiPartParser, FormParser, JSONParser],
    )
    @transaction.atomic
    def add_image(self, request, pk=None):
        product = self.get_object()
        serializer = ProductImageSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)

        angle_type = serializer.validated_data.get("angle_type", ProductImage.AngleType.FRONT)
        angle_order_map = {
            ProductImage.AngleType.FRONT: 0,
            ProductImage.AngleType.BACK: 1,
            ProductImage.AngleType.SIDE: 2,
            ProductImage.AngleType.DETAIL: 3,
        }
        desired_order = serializer.validated_data.get(
            "display_order", angle_order_map.get(angle_type, 0)
        )

        # Replace existing photo in the same slot if re-uploading that angle
        existing = ProductImage.objects.filter(product=product, angle_type=angle_type).first()
        if existing is None and product.images.count() >= MAX_PRODUCT_IMAGES:
            return Response(
                {"detail": f"Maximum {MAX_PRODUCT_IMAGES} images are allowed per product."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        image_file = serializer.validated_data.get("image_file")
        image_key = serializer.validated_data.get("image_key") or (
            image_file.name if image_file else ""
        )
        file_size = image_file.size if image_file else 0

        if existing:
            if image_file:
                existing.image_file = image_file
                existing.file_size = file_size
            existing.image_key = image_key
            existing.alt_text = serializer.validated_data.get("alt_text", existing.alt_text)
            existing.is_approved = False  # Re-upload requires manager approval again
            existing.save()
            return Response(
                ProductImageSerializer(existing, context={"request": request}).data,
                status=status.HTTP_200_OK,
            )

        # Guarantee non-colliding display_order
        used_orders = set(product.images.values_list("display_order", flat=True))
        if desired_order in used_orders:
            desired_order = next((i for i in range(MAX_PRODUCT_IMAGES) if i not in used_orders), 0)

        image = ProductImage.objects.create(
            product=product,
            image_file=image_file,
            image_key=image_key,
            angle_type=angle_type,
            alt_text=serializer.validated_data.get("alt_text", ""),
            is_primary=desired_order == 0,
            is_approved=False,
            file_size=file_size,
            display_order=desired_order,
        )
        return Response(
            ProductImageSerializer(image, context={"request": request}).data,
            status=status.HTTP_201_CREATED,
        )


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

        # Selective image approval by manager
        if self.target_status == Product.Status.PUBLISHED:
            all_images = list(product.images.all())
            approved_ids = serializer.validated_data.get("approved_image_ids")
            if all_images:
                if approved_ids is not None:
                    selected_set = {str(uid) for uid in approved_ids}
                    valid_ids = {str(img.id) for img in all_images}
                    chosen = selected_set & valid_ids
                    if not chosen:
                        return Response(
                            {
                                "approved_image_ids": (
                                    "Please select at least 1 image to show on the marketplace."
                                )
                            },
                            status=status.HTTP_400_BAD_REQUEST,
                        )
                    first_primary_done = False
                    for img in all_images:
                        is_sel = str(img.id) in chosen
                        img.is_approved = is_sel
                        if is_sel and not first_primary_done:
                            img.is_primary = True
                            first_primary_done = True
                        else:
                            img.is_primary = False
                        img.save(update_fields=["is_approved", "is_primary"])
                else:
                    # Backward-compatible default: approve all existing images
                    product.images.update(is_approved=True)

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
        return Response(
            ProductSerializer(
                product, context={"request": request, "show_all_images": True}
            ).data
        )


class ManagerApproveProductView(_ManagerProductDecisionView):
    decision = ProductApprovalReview.Decision.APPROVED
    target_status = Product.Status.PUBLISHED


class ManagerRejectProductView(_ManagerProductDecisionView):
    decision = ProductApprovalReview.Decision.REJECTED
    target_status = Product.Status.REJECTED


class ManagerDeleteProductView(APIView):
    """Permanently delete a product (manager/admin, audited & ProtectedError-safe)."""

    permission_classes = [IsManagerOrAdmin]

    @extend_schema(tags=["Products"], summary="Delete a product (manager/admin)")
    def delete(self, request, pk):
        from django.db.models import ProtectedError

        product = Product.objects.select_related("seller").filter(pk=pk).first()
        if not product:
            return Response({"detail": "Product not found."}, status=status.HTTP_404_NOT_FOUND)
        snapshot = {"title": product.title, "shop_name": product.seller.shop_name}
        try:
            product.delete()
        except ProtectedError:
            return Response(
                {
                    "detail": (
                        "This product is referenced by existing order records and cannot be "
                        "hard-deleted. Archive or reject it instead."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )
        log_audit_event(
            actor=request.user,
            action="PRODUCT_DELETED",
            target_type="Product",
            target_id=str(pk),
            old_values=snapshot,
        )
        return Response({"message": "Product deleted permanently."}, status=status.HTTP_200_OK)
