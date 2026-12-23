from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import generics, status
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.sellers.models import (
    SellerDocument,
    SellerProfile,
    SellerStatusHistory,
    SellerVerification,
)
from apps.sellers.serializers import (
    SellerApplySerializer,
    SellerDecisionSerializer,
    SellerDocumentSerializer,
    SellerProfileSerializer,
    SellerStatusHistorySerializer,
    SellerVerificationSerializer,
)
from apps.sellers.services import transition_seller_status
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
        qs = SellerProfile.objects.select_related("user", "business_address").all()
        status_param = self.request.query_params.get("status")
        if status_param:
            qs = qs.filter(seller_status=status_param.upper())
        return qs


class ManagerSellerDetailView(generics.RetrieveAPIView):
    serializer_class = SellerProfileSerializer
    permission_classes = [IsManagerOrAdmin]
    queryset = SellerProfile.objects.select_related("user", "business_address").all()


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
