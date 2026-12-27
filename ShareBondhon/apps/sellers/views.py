from decimal import Decimal

from django.db.models import Count, ProtectedError, Q, Sum
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import generics, status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.sellers.models import (
    SellerDocument,
    SellerProfile,
    SellerStatusHistory,
    SellerVerification,
    SellerWarning,
)
from apps.sellers.serializers import (
    SellerApplySerializer,
    SellerDecisionSerializer,
    SellerDocumentSerializer,
    SellerProfileSerializer,
    SellerStatusHistorySerializer,
    SellerVerificationSerializer,
    SellerWarningCreateSerializer,
    SellerWarningSerializer,
)
from apps.sellers.services import issue_seller_warning, transition_seller_status
from core.permissions import IsManagerOrAdmin, IsSeller, IsVerifiedActive


class SellerApplyView(APIView):
    """Allow an existing verified user to apply as a seller on the same account."""

    permission_classes = [IsVerifiedActive]

    @extend_schema(
        tags=["Sellers"],
        summary="Apply to become a seller",
        request=SellerApplySerializer,
        responses={201: SellerProfileSerializer},
    )
    def post(self, request):
        serializer = SellerApplySerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        seller = serializer.save()
        return Response(SellerProfileSerializer(seller).data, status=status.HTTP_201_CREATED)


class SellerMeView(APIView):
    permission_classes = [IsSeller]

    @extend_schema(tags=["Sellers"], summary="Get my seller profile", responses={200: SellerProfileSerializer})
    def get(self, request):
        return Response(SellerProfileSerializer(request.user.seller_profile, context={"request": request}).data)

    @extend_schema(
        tags=["Sellers"],
        summary="Update my seller profile",
        request=SellerProfileSerializer,
        responses={200: SellerProfileSerializer},
    )
    def patch(self, request):
        seller = request.user.seller_profile
        serializer = SellerProfileSerializer(
            seller, data=request.data, partial=True, context={"request": request}
        )
        serializer.is_valid(raise_exception=True)
        business_address = serializer.validated_data.get("business_address")
        if business_address and business_address.user_id != request.user.id:
            return Response(
                {"business_address": "You can only select your own address."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        serializer.save()
        return Response(serializer.data)


MAX_AVATAR_BYTES = 4 * 1024 * 1024  # 4 MB
ALLOWED_AVATAR_EXTS = {".jpg", ".jpeg", ".png", ".webp"}


def _detect_image_type(head: bytes) -> bool:
    if head.startswith(b"\xff\xd8\xff"):
        return True  # JPEG
    if head.startswith(b"\x89PNG\r\n\x1a\n"):
        return True  # PNG
    if head[:4] == b"RIFF" and head[8:12] == b"WEBP":
        return True  # WEBP
    return False


class SellerAvatarUploadView(APIView):
    """Upload or replace the seller's profile / shop photo (JPG/PNG/WEBP, max 4 MB)."""

    permission_classes = [IsSeller]

    @extend_schema(tags=["Sellers"], summary="Upload seller profile / shop avatar")
    def post(self, request):
        import os

        upload = request.FILES.get("profile_image") or request.FILES.get("image") or request.FILES.get("file")
        if not upload:
            return Response(
                {"profile_image": "Please select an image file."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if upload.size > MAX_AVATAR_BYTES:
            return Response(
                {"profile_image": "Image size must be 4 MB or less."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        ext = os.path.splitext(upload.name or "")[1].lower()
        if ext not in ALLOWED_AVATAR_EXTS:
            return Response(
                {"profile_image": "Only JPG, PNG, or WEBP images are allowed."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        head = upload.read(16)
        upload.seek(0)
        if not _detect_image_type(head):
            return Response(
                {"profile_image": "File content is not a valid JPG, PNG, or WEBP image."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        seller = request.user.seller_profile
        if seller.profile_image:
            seller.profile_image.delete(save=False)
        seller.profile_image = upload
        seller.save(update_fields=["profile_image"])
        return Response(
            SellerProfileSerializer(seller, context={"request": request}).data,
            status=status.HTTP_200_OK,
        )


class SellerDocumentListCreateView(generics.ListCreateAPIView):
    serializer_class = SellerDocumentSerializer
    permission_classes = [IsSeller]

    def get_queryset(self):
        return SellerDocument.objects.filter(seller=self.request.user.seller_profile)

    def perform_create(self, serializer):
        serializer.save(seller=self.request.user.seller_profile)


class SellerVerificationListCreateView(generics.ListCreateAPIView):
    serializer_class = SellerVerificationSerializer
    permission_classes = [IsSeller]

    def get_queryset(self):
        return SellerVerification.objects.filter(seller=self.request.user.seller_profile)

    def perform_create(self, serializer):
        serializer.save(seller=self.request.user.seller_profile)


class SellerMyHistoryView(generics.ListAPIView):
    serializer_class = SellerStatusHistorySerializer
    permission_classes = [IsSeller]

    def get_queryset(self):
        return SellerStatusHistory.objects.filter(seller=self.request.user.seller_profile)


class ManagerSellerListView(generics.ListAPIView):
    serializer_class = SellerProfileSerializer
    permission_classes = [IsManagerOrAdmin]

    @extend_schema(
        tags=["Sellers"],
        summary="List seller applications (manager/admin)",
        parameters=[
            OpenApiParameter(
                name="status",
                type=str,
                location=OpenApiParameter.QUERY,
                enum=SellerProfile.Status.values,
            )
        ],
    )
    def get(self, request, *args, **kwargs):
        return super().get(request, *args, **kwargs)

    def get_queryset(self):
        qs = (
            SellerProfile.objects.select_related("user", "business_address")
            .annotate(
                annotated_warning_count=Count(
                    "warnings",
                    filter=Q(warnings__warning_type=SellerWarning.WarningType.WARNING),
                ),
                annotated_remark_count=Count(
                    "warnings",
                    filter=Q(warnings__warning_type=SellerWarning.WarningType.REMARK),
                ),
            )
            .all()
        )
        status_param = self.request.query_params.get("status")
        if status_param:
            qs = qs.filter(seller_status=status_param.upper())
        return qs


class ManagerSellerDetailView(APIView):
    """Retrieve complete seller application dossier for manager review."""

    permission_classes = [IsManagerOrAdmin]

    @extend_schema(tags=["Sellers"], summary="Get full seller application details for review")
    def get(self, request, pk):
        seller = (
            SellerProfile.objects.select_related("user", "business_address")
            .prefetch_related("documents", "verifications", "status_history", "warnings__issued_by")
            .filter(pk=pk)
            .first()
        )
        if not seller:
            return Response({"detail": "Seller not found."}, status=status.HTTP_404_NOT_FOUND)

        data = SellerProfileSerializer(seller, context={"request": request}).data
        data["business_address_details"] = (
            seller.business_address.to_snapshot() if seller.business_address else None
        )
        data["documents"] = SellerDocumentSerializer(seller.documents.all(), many=True).data
        data["verifications"] = SellerVerificationSerializer(
            seller.verifications.all(), many=True
        ).data
        data["status_history"] = SellerStatusHistorySerializer(
            seller.status_history.all(), many=True
        ).data
        data["warnings"] = SellerWarningSerializer(seller.warnings.all(), many=True).data
        data["product_count"] = seller.products.count()
        data["order_count"] = seller.seller_orders.count()
        data["user_id"] = str(seller.user_id)

        # Seller financial & payout details for manager inspection
        wallet = getattr(seller, "wallet", None)
        earnings_agg = seller.seller_orders.exclude(status="CANCELLED").aggregate(
            gross_sales=Sum("subtotal"),
            total_commission=Sum("commission_amount"),
            total_earning=Sum("seller_earning"),
        )
        settled_agg = seller.seller_orders.filter(status="DELIVERED").aggregate(
            settled_earning=Sum("seller_earning"),
            settled_commission=Sum("commission_amount"),
        )
        pending_agg = seller.seller_orders.exclude(status__in=("DELIVERED", "CANCELLED")).aggregate(
            pending_earning=Sum("seller_earning"),
        )
        data["wallet"] = {
            "available_balance": str(wallet.available_balance if wallet else Decimal("0.00")),
            "pending_balance": str(wallet.pending_balance if wallet else Decimal("0.00")),
            "updated_at": wallet.updated_at if wallet else None,
            "gross_sales": str(earnings_agg["gross_sales"] or Decimal("0.00")),
            "total_commission": str(earnings_agg["total_commission"] or Decimal("0.00")),
            "total_earning": str(earnings_agg["total_earning"] or Decimal("0.00")),
            "settled_earning": str(settled_agg["settled_earning"] or Decimal("0.00")),
            "settled_commission": str(settled_agg["settled_commission"] or Decimal("0.00")),
            "pending_earning": str(pending_agg["pending_earning"] or Decimal("0.00")),
        }
        data["payouts"] = [
            {
                "id": str(po.id),
                "payout_number": po.payout_number,
                "amount": str(po.amount),
                "payment_method": po.payment_method,
                "account_reference": po.account_reference,
                "status": po.status,
                "processed_at": po.processed_at,
                "created_at": po.created_at,
            }
            for po in seller.payouts.all()[:20]
        ]
        data["recent_orders"] = [
            {
                "id": str(so.id),
                "order_id": str(so.order_id),
                "order_number": so.order.order_number,
                "order_status": so.status,
                "payment_status": so.order.payment_status,
                "subtotal": str(so.subtotal),
                "commission_amount": str(so.commission_amount),
                "seller_earning": str(so.seller_earning),
                "created_at": so.created_at,
            }
            for so in seller.seller_orders.select_related("order").all()[:20]
        ]
        return Response(data)


class _ManagerSellerTransitionView(APIView):
    permission_classes = [IsManagerOrAdmin]
    target_status = None
    require_reason = False

    def patch(self, request, pk):
        seller = SellerProfile.objects.select_related("user").filter(pk=pk).first()
        if not seller:
            return Response({"detail": "Seller not found."}, status=status.HTTP_404_NOT_FOUND)
        serializer = SellerDecisionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        reason = serializer.validated_data.get("reason", "").strip()
        if self.require_reason and not reason:
            return Response({"reason": "A reason is required."}, status=status.HTTP_400_BAD_REQUEST)
        seller = transition_seller_status(
            seller=seller,
            new_status=self.target_status,
            actor_user=request.user,
            reason=reason,
        )
        return Response(SellerProfileSerializer(seller).data)


class ManagerApproveSellerView(_ManagerSellerTransitionView):
    target_status = SellerProfile.Status.APPROVED


class ManagerRejectSellerView(_ManagerSellerTransitionView):
    target_status = SellerProfile.Status.REJECTED
    require_reason = True


class ManagerSuspendSellerView(_ManagerSellerTransitionView):
    target_status = SellerProfile.Status.SUSPENDED
    require_reason = True


class ManagerDeleteSellerView(APIView):
    """Permanently delete a seller profile (guarded by ProtectedError + audit log)."""

    permission_classes = [IsManagerOrAdmin]

    @extend_schema(tags=["Sellers"], summary="Delete a seller profile (manager/admin)")
    def delete(self, request, pk):
        from apps.audit_logs.models import AuditLog

        seller = SellerProfile.objects.select_related("user").filter(pk=pk).first()
        if not seller:
            return Response({"detail": "Seller not found."}, status=status.HTTP_404_NOT_FOUND)
        snapshot = {"shop_name": seller.shop_name, "email": seller.user.email}
        try:
            seller.delete()
        except ProtectedError:
            return Response(
                {
                    "detail": (
                        "This seller has linked orders, products, or payout records and cannot be "
                        "hard-deleted. Suspend the seller instead."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )
        AuditLog.objects.create(
            actor=request.user,
            action="SELLER_DELETED",
            target_type="SellerProfile",
            target_id=str(pk),
            old_values=snapshot,
        )
        return Response({"message": "Seller profile deleted permanently."}, status=status.HTTP_200_OK)


class ManagerWarnSellerView(APIView):
    """Send a persistent remark or warning to any seller (even if APPROVED)."""

    permission_classes = [IsManagerOrAdmin]

    @extend_schema(
        tags=["Sellers"],
        summary="Issue a warning or remark to a seller",
        request=SellerWarningCreateSerializer,
        responses={201: SellerWarningSerializer},
    )
    def post(self, request, pk):
        seller = SellerProfile.objects.select_related("user").filter(pk=pk).first()
        if not seller:
            return Response({"detail": "Seller not found."}, status=status.HTTP_404_NOT_FOUND)
        serializer = SellerWarningCreateSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        record, total_warnings = issue_seller_warning(
            seller=seller,
            actor_user=request.user,
            message=serializer.validated_data["message"],
            warning_type=serializer.validated_data["warning_type"],
        )
        data = SellerWarningSerializer(record).data
        data["total_warnings"] = total_warnings
        return Response(data, status=status.HTTP_201_CREATED)


class ManagerSellerWarningListView(APIView):
    """List full warning and remark history and totals for a seller."""

    permission_classes = [IsManagerOrAdmin]

    @extend_schema(tags=["Sellers"], summary="Get warning & remark history for a seller")
    def get(self, request, pk):
        seller = SellerProfile.objects.select_related("user").filter(pk=pk).first()
        if not seller:
            return Response({"detail": "Seller not found."}, status=status.HTTP_404_NOT_FOUND)
        qs = SellerWarning.objects.select_related("seller", "user", "issued_by").filter(seller=seller)
        return Response(
            {
                "seller_id": str(seller.id),
                "shop_name": seller.shop_name,
                "user_email": seller.user.email,
                "total_warnings": qs.filter(warning_type=SellerWarning.WarningType.WARNING).count(),
                "total_remarks": qs.filter(warning_type=SellerWarning.WarningType.REMARK).count(),
                "results": SellerWarningSerializer(qs, many=True).data,
            }
        )


class SellerMyWarningsView(generics.ListAPIView):
    """Allow a seller to view remarks and warnings issued to their account."""

    serializer_class = SellerWarningSerializer
    permission_classes = [IsSeller]

    def get_queryset(self):
        return SellerWarning.objects.select_related("seller", "user", "issued_by").filter(
            seller=self.request.user.seller_profile
        )
