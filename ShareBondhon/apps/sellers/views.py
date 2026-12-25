from django.db.models import Count, Q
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
        return Response(SellerProfileSerializer(request.user.seller_profile).data)

    @extend_schema(
        tags=["Sellers"],
        summary="Update my seller profile",
        request=SellerProfileSerializer,
        responses={200: SellerProfileSerializer},
    )
    def patch(self, request):
        seller = request.user.seller_profile
        serializer = SellerProfileSerializer(seller, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        business_address = serializer.validated_data.get("business_address")
        if business_address and business_address.user_id != request.user.id:
            return Response(
                {"business_address": "You can only select your own address."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        serializer.save()
        return Response(serializer.data)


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

        data = SellerProfileSerializer(seller).data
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
